import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { usePlayback, loadStored, saveStored, SPEEDS } from '../../player/usePlayback'
import { ControlBar, type MenuName } from '../controls/ControlBar'
import { DEFAULT_SUB_STYLE, type SubStyle } from '../controls/Menus'
import { Icon } from '../controls/Icons'
import { safeUrl } from '../../lib/url'
import type { ControlName, PlayerConfig, PlayerEvents } from '../../types/player'

interface Props extends PlayerEvents {
  config: PlayerConfig
  /** Fill the whole viewport instead of a 16:9 box (used by the embed page). */
  fill?: boolean
}

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void }
type FsVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void }

export function Player({ config, fill, ...events }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const pb = usePlayback(videoRef, config, events)
  const { state: s, actions: a } = pb

  const [ui, setUi] = useState(true)
  const [menu, setMenu] = useState<MenuName>(null)
  const [fs, setFs] = useState(false)
  const [canFs, setCanFs] = useState(false)
  const [hud, setHud] = useState<{ text: string; k: number } | null>(null)
  const [subStyle, setSubStyleState] = useState<SubStyle>(() => ({ ...DEFAULT_SUB_STYLE, ...loadStored<Partial<SubStyle>>('tfp:substyle', {}) }))
  const setSubStyle = (v: SubStyle) => { setSubStyleState(v); saveStored('tfp:substyle', v) }

  const show = useCallback((c: ControlName) => config.controls?.[c] !== false, [config.controls])
  const step = config.seekStep ?? 10
  const accent = config.accent && /^#[0-9a-f]{3,8}$/i.test(config.accent) ? config.accent : undefined
  const logo = safeUrl(config.logo) ?? '/logo.svg'
  const poster = safeUrl(config.poster)
  const onNext = config.nextEpisode && events.onNextEpisode ? events.onNextEpisode : undefined

  // ---- controls auto-hide ----
  const timer = useRef<number>()
  const hover = useRef(false)
  const live = useRef({ playing: false, menu: null as MenuName })
  live.current = { playing: s.playing, menu }
  const poke = useCallback(() => {
    setUi(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { if (!hover.current && !live.current.menu && live.current.playing) setUi(false) }, 2800)
  }, [])
  useEffect(() => { if (s.playing && !menu) poke(); else { window.clearTimeout(timer.current); setUi(true) } }, [s.playing, menu, poke])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // ---- fullscreen ----
  useEffect(() => {
    const r = rootRef.current as FsEl | null, v = videoRef.current as FsVideo | null
    setCanFs(!!(r?.requestFullscreen || r?.webkitRequestFullscreen || v?.webkitEnterFullscreen))
    const h = () => setFs(!!(document.fullscreenElement ?? (document as FsDoc).webkitFullscreenElement))
    document.addEventListener('fullscreenchange', h); document.addEventListener('webkitfullscreenchange', h)
    return () => { document.removeEventListener('fullscreenchange', h); document.removeEventListener('webkitfullscreenchange', h) }
  }, [])
  const toggleFs = useCallback(() => {
    const r = rootRef.current as FsEl, v = videoRef.current as FsVideo
    const doc = document as FsDoc
    if (document.fullscreenElement || doc.webkitFullscreenElement) { (document.exitFullscreen ?? doc.webkitExitFullscreen)?.call(document); return }
    if (r.requestFullscreen) r.requestFullscreen().catch(() => {})
    else if (r.webkitRequestFullscreen) r.webkitRequestFullscreen()
    else v.webkitEnterFullscreen?.() // iPhone: native fullscreen player
  }, [])

  // ---- HUD toast ----
  const hudTimer = useRef<number>()
  const flash = useCallback((text: string) => {
    setHud({ text, k: Date.now() })
    window.clearTimeout(hudTimer.current)
    hudTimer.current = window.setTimeout(() => setHud(null), 900)
  }, [])

  // ---- keyboard ----
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    poke()
    const t = e.target as HTMLElement
    const onControl = !!t.closest('button, [role^="menuitem"]')
    const onRange = t instanceof HTMLInputElement && t.type === 'range'
    if (e.key === 'Escape') { if (menu) { setMenu(null); e.stopPropagation() } return }
    if ((e.key === ' ' || e.key === 'Enter') && onControl) return
    if (onRange && e.key.startsWith('Arrow')) return
    const v = s.duration
    let handled = true
    switch (e.key) {
      case ' ': case 'k': a.toggle(); flash(s.playing ? '⏸ Pause' : '▶ Play'); break
      case 'ArrowLeft': case 'j': a.seekBy(-step); flash(`−${step}s`); break
      case 'ArrowRight': case 'l': a.seekBy(step); flash(`+${step}s`); break
      case 'ArrowUp': a.setVolume((s.muted ? 0 : s.volume) + 0.05); flash(`Volume ${Math.min(100, Math.round(((s.muted ? 0 : s.volume) + 0.05) * 100))}%`); break
      case 'ArrowDown': a.setVolume((s.muted ? 0 : s.volume) - 0.05); flash(`Volume ${Math.max(0, Math.round(((s.muted ? 0 : s.volume) - 0.05) * 100))}%`); break
      case 'm': a.toggleMute(); flash(s.muted ? 'Unmuted' : 'Muted'); break
      case 'f': if (show('fullscreen')) toggleFs(); break
      case 'p': if (show('pip') && s.pipSupported) a.togglePip(); break
      case 'c': {
        const subs = config.subtitles ?? []
        if (show('subtitles') && subs.length) { const next = s.activeTrack ? null : subs[0].id; a.setTrack(next); flash(next ? `Subtitles: ${subs[0].label}` : 'Subtitles off') }
        break
      }
      case 'Home': a.seek(0); break
      case 'End': if (v) a.seek(v - 0.1); break
      case '<': case '>': {
        const i = SPEEDS.indexOf(s.rate) + (e.key === '>' ? 1 : -1)
        const r = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i))]; a.setRate(r); flash(`${r}×`); break
      }
      default:
        if (/^[0-9]$/.test(e.key) && v) a.seek((Number(e.key) / 10) * v)
        else handled = false
    }
    if (handled) e.preventDefault()
  }

  // ---- pointer gestures on the video surface ----
  const lastTap = useRef({ t: 0, side: 0 })
  const lastClick = useRef(0)
  const onSurfaceUp = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.tfp-bottom, .tfp-float, .tfp-error, .tfp-start-btn')) return
    if (menu) { setMenu(null); return }
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return
      const now = Date.now()
      if (now - lastClick.current < 300) { if (show('fullscreen')) toggleFs() ; lastClick.current = 0 } else { a.toggle(); lastClick.current = now }
      return
    }
    const r = e.currentTarget.getBoundingClientRect()
    const side = (e.clientX - r.left) / r.width < 0.4 ? -1 : (e.clientX - r.left) / r.width > 0.6 ? 1 : 0
    const now = Date.now()
    if (side !== 0 && side === lastTap.current.side && now - lastTap.current.t < 320 && show('skip')) {
      a.seekBy(side * step); flash(`${side > 0 ? '+' : '−'}${step}s`); poke(); lastTap.current = { t: 0, side: 0 }; return
    }
    lastTap.current = { t: now, side }
    if (ui && s.playing) { window.clearTimeout(timer.current); setUi(false) } else poke()
  }

  const inIntro = !!config.skipIntro && s.current >= config.skipIntro.start && s.current < config.skipIntro.end
  const idle = !ui && s.playing
  const style = accent ? ({ ['--tfp-accent' as string]: accent } as CSSProperties) : undefined
  const showTop = show('logo') || (show('title') && config.title)
  const facts = [
    typeof config.rating === 'number' && Number.isFinite(config.rating) ? <span key="rating" className="tfp-rating">★ {config.rating.toFixed(1)}</span> : null,
    typeof config.year === 'number' && Number.isInteger(config.year) ? <span key="year">{config.year}</span> : null,
    typeof config.runtime === 'number' && config.runtime > 0 ? <span key="runtime">{Math.round(config.runtime)} min</span> : null
  ].filter(Boolean)

  return (
    <div ref={rootRef} className={`tfp${fill ? ' tfp--fill' : ''}${idle ? ' tfp--idle' : ''}`} style={style} tabIndex={0}
      role="region" aria-label={config.title ? `${config.title} video player` : 'Video player'}
      onKeyDown={onKeyDown} onPointerMove={(e) => { if (e.pointerType === 'mouse') poke() }} onFocus={poke}>
      <video ref={videoRef} className="tfp-video" playsInline preload="metadata" aria-label={config.title ?? 'Video'} />
      <div className="tfp-surface" onPointerUp={onSurfaceUp} onDoubleClick={(e) => e.preventDefault()}>
        <div className={`tfp-subs tfp-subs--${subStyle.size} tfp-subs--${subStyle.bg} tfp-subs--${subStyle.color}${ui ? ' is-lifted' : ''}`} aria-hidden="true">
          {s.cueText && <span>{s.cueText}</span>}
        </div>

        {showTop && (
          <div className={`tfp-top${ui || !s.started ? '' : ' is-hidden'}`}>
            {show('logo') && <img src={logo} alt="" className="tfp-logo" />}
            {show('title') && config.title && <span className="tfp-title">{config.title}</span>}
          </div>
        )}

        {!s.started && !s.error && (
          <div className="tfp-start" style={poster ? { backgroundImage: `url("${poster}")` } : undefined}>
            <button className="tfp-start-btn" aria-label={`Play${config.title ? ` ${config.title}` : ''}`} onClick={a.play}>
              <svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="45" /><path d="M39 31v34l28-17z" /></svg>
            </button>
          </div>
        )}

        {s.started && s.buffering && !s.error && !s.ended && <div className="tfp-spinner" role="status" aria-label="Buffering"><i /></div>}
        {hud && <div key={hud.k} className="tfp-hud" aria-live="polite">{hud.text}</div>}

        {config.title && !s.error && (
          <div className={`tfp-movie-info${ui || !s.started ? '' : ' is-hidden'}`}>
            <h1>{config.title}</h1>
            {facts.length > 0 && <div className="tfp-facts">{facts}</div>}
          </div>
        )}

        {inIntro && !s.error && <button className="tfp-float tfp-skip" onClick={() => a.seek(config.skipIntro!.end)}>Skip intro</button>}

        {s.ended && !s.error && (
          <div className="tfp-end">
            <button className="tfp-pill" onClick={() => { a.seek(0); a.play() }}><Icon name="retry" size={18} />Replay</button>
            {onNext && <button className="tfp-pill tfp-pill--primary" onClick={onNext}><Icon name="next" size={18} />{config.nextEpisode?.label ?? 'Next episode'}</button>}
          </div>
        )}

        {s.error && (
          <div className="tfp-error" role="alert">
            <p className="tfp-error-title">Can’t play this video</p>
            <p>{s.error.message}</p>
            <button className="tfp-pill tfp-pill--primary" onClick={a.retry}><Icon name="retry" size={18} />Try again</button>
          </div>
        )}

        {s.started && !s.error && (
          <div className={`tfp-bottom${ui ? '' : ' is-hidden'}`} onPointerEnter={() => { hover.current = true }} onPointerLeave={() => { hover.current = false; poke() }}>
            <ControlBar pb={pb} config={config} show={show} menu={menu} setMenu={setMenu} fullscreen={fs} canFullscreen={canFs}
              onFullscreen={toggleFs} subStyle={subStyle} onSubStyle={setSubStyle} onNext={onNext} />
          </div>
        )}
      </div>
    </div>
  )
}
