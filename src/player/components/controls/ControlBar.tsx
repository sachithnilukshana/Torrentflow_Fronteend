import { formatTime } from '../../lib/format'
import { Icon } from './Icons'
import { SeekBar } from './SeekBar'
import { CaptionsMenu, SettingsMenu, type SubStyle } from './Menus'
import type { usePlayback } from '../../player/usePlayback'
import type { ControlName, PlayerConfig } from '../../types/player'

type PB = ReturnType<typeof usePlayback>
export type MenuName = 'settings' | 'captions' | null

interface Props {
  pb: PB; config: PlayerConfig; show: (c: ControlName) => boolean
  menu: MenuName; setMenu(m: MenuName): void
  fullscreen: boolean; canFullscreen: boolean; onFullscreen(): void
  subStyle: SubStyle; onSubStyle(s: SubStyle): void
  onNext?: () => void
}

export function ControlBar({ pb, config, show, menu, setMenu, fullscreen, canFullscreen, onFullscreen, subStyle, onSubStyle, onNext }: Props) {
  const { state: s, actions: a } = pb
  const step = config.seekStep ?? 10
  const subs = config.subtitles ?? []
  const showSubs = show('subtitles') && subs.length > 0
  const showSpeed = show('speed')
  const showQuality = show('quality') && s.levels.length > 1
  const showGear = showSpeed || showQuality || showSubs
  const toggleMenu = (m: Exclude<MenuName, null>) => setMenu(menu === m ? null : m)
  return (
    <div className="tfp-controls" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <SeekBar current={s.current} duration={s.duration} buffered={s.buffered} onSeek={a.seek} />
      <div className="tfp-row">
        <button className="tfp-btn" aria-label={s.playing ? 'Pause' : 'Play'} onClick={a.toggle}><Icon name={s.playing ? 'pause' : 'play'} /></button>
        {show('skip') && <>
          <button className="tfp-btn tfp-hide-xs" aria-label={`Back ${step} seconds`} onClick={() => a.seekBy(-step)}><Icon name="back" /></button>
          <button className="tfp-btn tfp-hide-xs" aria-label={`Forward ${step} seconds`} onClick={() => a.seekBy(step)}><Icon name="fwd" /></button>
        </>}
        {onNext && <button className="tfp-btn" aria-label={config.nextEpisode?.label ?? 'Next episode'} onClick={onNext}><Icon name="next" /></button>}
        {show('volume') && (
          <div className="tfp-vol">
            <button className="tfp-btn" aria-label={s.muted || s.volume === 0 ? 'Unmute' : 'Mute'} onClick={a.toggleMute}><Icon name={s.muted || s.volume === 0 ? 'mute' : 'volume'} /></button>
            <input type="range" aria-label="Volume" min={0} max={1} step={0.05} value={s.muted ? 0 : s.volume} onChange={(e) => a.setVolume(Number(e.target.value))}
              style={{ ['--p' as string]: `${(s.muted ? 0 : s.volume) * 100}%` }} />
          </div>
        )}
        <span className="tfp-time" aria-label="Elapsed and total time">{formatTime(s.current)} <i>/</i> {formatTime(s.duration)}</span>
        <span className="tfp-spacer" />
        {showSubs && (
          <div className="tfp-anchor">
            <button className="tfp-btn" aria-label="Subtitles" aria-haspopup="menu" aria-expanded={menu === 'captions'} data-on={s.activeTrack ? '' : undefined} onClick={() => toggleMenu('captions')}><Icon name="cc" /></button>
            {menu === 'captions' && <CaptionsMenu tracks={subs} active={s.activeTrack} error={s.subtitleError} onPick={(id) => { a.setTrack(id); setMenu(null) }} />}
          </div>
        )}
        {showGear && (
          <div className="tfp-anchor">
            <button className="tfp-btn" aria-label="Settings" aria-haspopup="menu" aria-expanded={menu === 'settings'} onClick={() => toggleMenu('settings')}><Icon name="gear" /></button>
            {menu === 'settings' && <SettingsMenu rate={s.rate} onRate={a.setRate} levels={s.levels} levelId={s.levelId} onLevel={a.setLevel}
              subStyle={subStyle} onSubStyle={onSubStyle} hasSubs={showSubs} showSpeed={showSpeed} showQuality={showQuality} />}
          </div>
        )}
        {show('pip') && s.pipSupported && <button className="tfp-btn tfp-hide-xs" aria-label="Picture in picture" aria-pressed={s.pip} onClick={a.togglePip}><Icon name="pip" /></button>}
        {show('fullscreen') && canFullscreen && <button className="tfp-btn" aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} onClick={onFullscreen}><Icon name={fullscreen ? 'fsx' : 'fs'} /></button>}
      </div>
    </div>
  )
}
