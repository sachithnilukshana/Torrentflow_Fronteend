import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icons'
import { SPEEDS } from '../../player/usePlayback'
import type { Level } from '../../player/engine'
import type { SubtitleTrackConfig } from '../../types/player'

export interface SubStyle { size: 's' | 'm' | 'l'; bg: 'none' | 'shadow' | 'box'; color: 'white' | 'yellow' }
export const DEFAULT_SUB_STYLE: SubStyle = { size: 'm', bg: 'shadow', color: 'white' }

interface Opt { id: string; label: string }
function Radio({ options, value, onPick }: { options: Opt[]; value: string; onPick(id: string): void }) {
  return (
    <>
      {options.map((o) => (
        <button key={o.id} role="menuitemradio" aria-checked={o.id === value} className="tfp-item" onClick={() => onPick(o.id)}>
          <span className="tfp-item-check">{o.id === value && <Icon name="check" size={16} />}</span>{o.label}
        </button>
      ))}
    </>
  )
}

function Panel({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.querySelector<HTMLElement>('[aria-checked="true"], button')?.focus() }, [label])
  return <div ref={ref} className="tfp-menu" role="menu" aria-label={label}>{children}</div>
}

export function CaptionsMenu({ tracks, active, error, onPick }: { tracks: SubtitleTrackConfig[]; active: string | null; error: boolean; onPick(id: string | null): void }) {
  return (
    <Panel label="Subtitles">
      <Radio value={active ?? 'off'} onPick={(id) => onPick(id === 'off' ? null : id)} options={[{ id: 'off', label: 'Off' }, ...tracks.map((t) => ({ id: t.id, label: t.label }))]} />
      {error && <p className="tfp-menu-note" role="alert">This subtitle file could not be loaded.</p>}
    </Panel>
  )
}

type View = 'root' | 'speed' | 'quality' | 'style'
interface SettingsProps {
  rate: number; onRate(r: number): void
  levels: Level[]; levelId: string; onLevel(id: string): void
  subStyle: SubStyle; onSubStyle(s: SubStyle): void; hasSubs: boolean
  showSpeed: boolean; showQuality: boolean
}
export function SettingsMenu(p: SettingsProps) {
  const [view, setView] = useState<View>('root')
  const row = (v: View, label: string, value: string) => (
    <button className="tfp-item tfp-item-row" role="menuitem" onClick={() => setView(v)}>
      <span>{label}</span><span className="tfp-item-val">{value}<Icon name="chev" size={14} /></span>
    </button>
  )
  const back = (title: string) => (
    <button className="tfp-item tfp-item-back" role="menuitem" onClick={() => setView('root')}><Icon name="back2" size={16} />{title}</button>
  )
  const levelLabel = p.levels.find((l) => l.id === p.levelId)?.label ?? 'Auto'
  const sty = p.subStyle
  const set = (patch: Partial<SubStyle>) => p.onSubStyle({ ...sty, ...patch })
  if (view === 'speed') return <Panel label="Playback speed">{back('Speed')}<Radio value={String(p.rate)} onPick={(id) => p.onRate(Number(id))} options={SPEEDS.map((s) => ({ id: String(s), label: s === 1 ? 'Normal' : `${s}×` }))} /></Panel>
  if (view === 'quality') return <Panel label="Quality">{back('Quality')}<Radio value={p.levelId} onPick={p.onLevel} options={p.levels} /></Panel>
  if (view === 'style') return (
    <Panel label="Subtitle style">
      {back('Subtitle style')}
      <p className="tfp-menu-h">Size</p>
      <Radio value={sty.size} onPick={(id) => set({ size: id as SubStyle['size'] })} options={[{ id: 's', label: 'Small' }, { id: 'm', label: 'Medium' }, { id: 'l', label: 'Large' }]} />
      <p className="tfp-menu-h">Colour</p>
      <Radio value={sty.color} onPick={(id) => set({ color: id as SubStyle['color'] })} options={[{ id: 'white', label: 'White' }, { id: 'yellow', label: 'Yellow' }]} />
      <p className="tfp-menu-h">Background</p>
      <Radio value={sty.bg} onPick={(id) => set({ bg: id as SubStyle['bg'] })} options={[{ id: 'none', label: 'None' }, { id: 'shadow', label: 'Shadow' }, { id: 'box', label: 'Box' }]} />
    </Panel>
  )
  return (
    <Panel label="Settings">
      {p.showSpeed && row('speed', 'Speed', p.rate === 1 ? 'Normal' : `${p.rate}×`)}
      {p.showQuality && row('quality', 'Quality', levelLabel)}
      {p.hasSubs && row('style', 'Subtitle style', '')}
    </Panel>
  )
}
