import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { PlayerConfig, PlayerEvents } from '../types/player'
import { PlaybackEngine, PlaybackError, describeMediaError, type Level } from './engine'

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]
const stripTags = (s: string) => s.replace(/<[^>]*>/g, '')

export function loadStored<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v === null ? fallback : (JSON.parse(v) as T) } catch { return fallback }
}
export function saveStored(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage unavailable */ }
}

export function usePlayback(videoRef: RefObject<HTMLVideoElement>, config: PlayerConfig, events: PlayerEvents = {}) {
  const evRef = useRef(events); evRef.current = events

  const explicit = config.source.qualities && config.source.qualities.length > 1 ? config.source.qualities : undefined
  const [explicitId, setExplicitId] = useState(explicit?.[0]?.id ?? '')
  const activeQ = explicit ? explicit.find((q) => q.id === explicitId) ?? explicit[0] : undefined
  const src = activeQ?.src ?? config.source.src
  const type = activeQ?.type ?? config.source.type

  const [adaptiveLevels, setAdaptiveLevels] = useState<Level[]>([])
  const [adaptiveId, setAdaptiveId] = useState('auto')
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [buffering, setBuffering] = useState(true)
  const [ended, setEnded] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolumeState] = useState(() => loadStored('tfp:volume', 1))
  const [muted, setMuted] = useState(() => loadStored('tfp:muted', false))
  const [rate, setRateState] = useState(1)
  const [error, setError] = useState<PlaybackError | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [pip, setPip] = useState(false)
  const [activeTrack, setActiveTrack] = useState<string | null>(null)
  const [cueText, setCueText] = useState('')
  const [subtitleError, setSubtitleError] = useState(false)

  const carry = useRef<{ time: number; playing: boolean } | null>(null)
  const engineRef = useRef<PlaybackEngine | null>(null)
  const trackEls = useRef(new Map<string, HTMLTrackElement>())
  const activeTrackRef = useRef<string | null>(null)

  const fail = useCallback((e: PlaybackError) => {
    setError(e); setBuffering(false); setPlaying(false)
    evRef.current.onError?.({ code: e.code, message: e.message })
  }, [])

  // ---- subtitle tracks (declared before the load effect so crossOrigin is set first) ----
  const subsKey = JSON.stringify(config.subtitles ?? [])
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const subs = config.subtitles ?? []
    const cors = subs.some((s) => { try { return new URL(s.src, location.href).origin !== location.origin } catch { return false } })
    if (cors) v.crossOrigin = 'anonymous'; else v.removeAttribute('crossorigin')
    const refresh = () => {
      const el = activeTrackRef.current ? trackEls.current.get(activeTrackRef.current) : undefined
      const cues = el?.track.activeCues ? Array.from(el.track.activeCues) as VTTCue[] : []
      setCueText(cues.map((c) => stripTags(c.text)).join('\n'))
    }
    const created: HTMLTrackElement[] = []
    for (const s of subs) {
      const el = document.createElement('track')
      el.kind = 'subtitles'; el.label = s.label; el.srclang = s.lang; el.src = s.src
      el.addEventListener('error', () => setSubtitleError(true))
      v.appendChild(el)
      el.track.mode = 'disabled'
      el.track.addEventListener('cuechange', refresh)
      trackEls.current.set(s.id, el); created.push(el)
    }
    setSubtitleError(false)
    const def = subs.find((s) => s.default)
    activeTrackRef.current = def?.id ?? null
    setActiveTrack(def?.id ?? null)
    if (def) trackEls.current.get(def.id)!.track.mode = 'hidden'
    return () => { created.forEach((el) => el.remove()); trackEls.current.clear(); setCueText('') }
  }, [subsKey, videoRef]) // eslint-disable-line react-hooks/exhaustive-deps

  const setTrack = useCallback((id: string | null) => {
    trackEls.current.forEach((el, key) => { el.track.mode = key === id ? 'hidden' : 'disabled' })
    activeTrackRef.current = id; setActiveTrack(id); setCueText(''); setSubtitleError(false)
  }, [])

  // ---- engine / source loading ----
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    setError(null); setBuffering(true); setAdaptiveLevels([]); setAdaptiveId('auto')
    const engine = new PlaybackEngine(v, { onLevels: setAdaptiveLevels, onLevelChange: setAdaptiveId, onError: fail })
    engineRef.current = engine
    const c = carry.current; carry.current = null
    const start = c?.time ?? config.startTime ?? 0
    const wantPlay = c ? c.playing : !!config.autoplay
    v.volume = volume; v.muted = muted; v.playbackRate = rate
    engine.load(src, type, start).then(async () => {
      if (!wantPlay || engineRef.current !== engine) return
      try { await v.play() } catch (e) {
        if ((e as DOMException).name === 'NotAllowedError' && !c) { v.muted = true; try { await v.play() } catch { /* blocked; user must press play */ } }
      }
    })
    return () => { engine.destroy(); if (engineRef.current === engine) engineRef.current = null }
  }, [src, type, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- media element events ----
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const on = <K extends keyof HTMLMediaElementEventMap>(n: K, f: () => void) => { v.addEventListener(n, f); return () => v.removeEventListener(n, f) }
    const offs = [
      on('play', () => { setPlaying(true); setStarted(true); setEnded(false) }),
      on('pause', () => setPlaying(false)),
      on('playing', () => setBuffering(false)),
      on('canplay', () => setBuffering(false)),
      on('waiting', () => setBuffering(true)),
      on('seeking', () => setBuffering(true)),
      on('seeked', () => setBuffering(false)),
      on('loadedmetadata', () => setDuration(v.duration)),
      on('durationchange', () => setDuration(v.duration)),
      on('timeupdate', () => { setCurrent(v.currentTime); evRef.current.onTimeUpdate?.(v.currentTime, v.duration) }),
      on('progress', () => {
        const b = v.buffered
        for (let i = 0; i < b.length; i++) if (v.currentTime >= b.start(i) && v.currentTime <= b.end(i)) { setBuffered(b.end(i)); return }
      }),
      on('volumechange', () => { setVolumeState(v.volume); setMuted(v.muted); saveStored('tfp:volume', v.volume); saveStored('tfp:muted', v.muted) }),
      on('ratechange', () => setRateState(v.playbackRate)),
      on('ended', () => { setEnded(true); setPlaying(false); evRef.current.onEnded?.() }),
      on('error', () => { if (v.getAttribute('src')) fail(describeMediaError(v.error)) }),
      on('enterpictureinpicture' as 'play', () => setPip(true)),
      on('leavepictureinpicture' as 'play', () => setPip(false)),
    ]
    return () => offs.forEach((o) => o())
  }, [videoRef, fail])

  // ---- actions ----
  const play = useCallback(() => { videoRef.current?.play().catch(() => {}) }, [videoRef])
  const pause = useCallback(() => videoRef.current?.pause(), [videoRef])
  const toggle = useCallback(() => { const v = videoRef.current; if (v) (v.paused || v.ended ? play() : pause()) }, [videoRef, play, pause])
  const seek = useCallback((t: number) => {
    const v = videoRef.current; if (!v || !Number.isFinite(v.duration)) return
    const x = Math.max(0, Math.min(v.duration, t)); v.currentTime = x; setCurrent(x)
  }, [videoRef])
  const seekBy = useCallback((d: number) => { const v = videoRef.current; if (v) seek(v.currentTime + d) }, [videoRef, seek])
  const setVolume = useCallback((x: number) => { const v = videoRef.current; if (!v) return; v.volume = Math.max(0, Math.min(1, x)); v.muted = x === 0 }, [videoRef])
  const toggleMute = useCallback(() => { const v = videoRef.current; if (v) { v.muted = !v.muted; if (!v.muted && v.volume === 0) v.volume = 0.5 } }, [videoRef])
  const setRate = useCallback((r: number) => { if (videoRef.current) videoRef.current.playbackRate = r }, [videoRef])
  const setLevel = useCallback((id: string) => {
    if (explicit) {
      const v = videoRef.current
      carry.current = { time: v?.currentTime ?? 0, playing: !!v && !v.paused }
      setExplicitId(id)
    } else engineRef.current?.setLevel(id)
  }, [explicit, videoRef])
  const togglePip = useCallback(async () => {
    const v = videoRef.current; if (!v) return
    try { document.pictureInPictureElement ? await document.exitPictureInPicture() : await v.requestPictureInPicture() } catch { /* not allowed right now */ }
  }, [videoRef])
  const retry = useCallback(() => {
    const v = videoRef.current
    carry.current = { time: v?.currentTime || config.startTime || 0, playing: true }
    setAttempt((a) => a + 1)
  }, [videoRef, config.startTime])

  const levels: Level[] = explicit ? explicit.map((q) => ({ id: q.id, label: q.label })) : adaptiveLevels
  const levelId = explicit ? (activeQ?.id ?? '') : adaptiveId
  const pipSupported = typeof document !== 'undefined' && !!document.pictureInPictureEnabled

  return {
    state: { playing, started, buffering, ended, current, duration, buffered, volume, muted, rate, error, pip, activeTrack, cueText, subtitleError, levels, levelId, pipSupported },
    actions: { play, pause, toggle, seek, seekBy, setVolume, toggleMute, setRate, setLevel, setTrack, togglePip, retry },
  }
}
