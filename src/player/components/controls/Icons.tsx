const P: Record<string, string> = {
  play: 'M8 5.5v13l11-6.5z',
  pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
  volume: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6M17.8 6.8a8 8 0 0 1 0 10.4',
  mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  fs: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  fsx: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 13a7.6 7.6 0 0 0 0-2l2-1.5-2-3.5-2.3 1a7.5 7.5 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.5 7.5 0 0 0-1.7 1l-2.3-1-2 3.5 2 1.5a7.6 7.6 0 0 0 0 2l-2 1.5 2 3.5 2.3-1a7.5 7.5 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 1.7-1l2.3 1 2-3.5z',
  cc: 'M3.5 6.5h17v11h-17zM10.5 10.5H9a1.5 1.5 0 0 0 0 3h1.5M17 10.5h-1.5a1.5 1.5 0 0 0 0 3H17',
  pip: 'M3.5 5.5h17v13h-17zM12 12h6.5v5H12z',
  back: 'M12 5a7 7 0 1 1-7 7M12 2.5L8.5 5 12 7.5M9.2 10v4.5M13.5 10h-2v2h2v2.5h-2',
  fwd: 'M12 5a7 7 0 1 0 7 7M12 2.5L15.5 5 12 7.5M9.2 10v4.5M13.5 10h-2v2h2v2.5h-2',
  next: 'M6 5.5v13l9-6.5zM18 5.5v13',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chev: 'M9 5l7 7-7 7',
  back2: 'M15 5l-7 7 7 7',
  retry: 'M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5',
}
const FILLED = new Set(['play', 'pause', 'next'])
export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const filled = FILLED.has(name)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill={filled ? 'currentColor' : 'none'} stroke={filled && name !== 'next' ? 'none' : 'currentColor'}
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={P[name]} />
    </svg>
  )
}
