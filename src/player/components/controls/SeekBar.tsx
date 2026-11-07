import { useState } from 'react'
import { formatTime } from '../../lib/format'

interface Props { current: number; duration: number; buffered: number; onSeek(t: number): void }

export function SeekBar({ current, duration, buffered, onSeek }: Props) {
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null)
  const live = !Number.isFinite(duration) || duration <= 0
  const pct = live ? 0 : (current / duration) * 100
  const buf = live ? 0 : Math.max(pct, (buffered / duration) * 100)
  return (
    <div className="tfp-seek"
      onPointerMove={(e) => {
        if (live) return
        const r = e.currentTarget.getBoundingClientRect()
        const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
        setHover({ x: f * 100, t: f * duration })
      }}
      onPointerLeave={() => setHover(null)}>
      <input type="range" aria-label="Seek" min={0} max={live ? 0 : duration} step={0.1} value={live ? 0 : current} disabled={live}
        aria-valuetext={live ? 'Not seekable' : `${formatTime(current)} of ${formatTime(duration)}`}
        style={{ ['--p' as string]: `${pct}%`, ['--b' as string]: `${buf}%` }}
        onChange={(e) => onSeek(Number(e.target.value))} />
      {hover && <span className="tfp-seek-tip" style={{ left: `${hover.x}%` }}>{formatTime(hover.t)}</span>}
    </div>
  )
}
