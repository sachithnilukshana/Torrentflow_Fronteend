import type Hls from 'hls.js'
import type { SourceType } from '../types/player'
import { safeUrl } from '../lib/url'

export type SourceKind = 'native' | 'hls' | 'dash'
export type ErrorCode = 'invalid-url' | 'unsupported' | 'network' | 'media' | 'unavailable' | 'unknown'
export interface Level { id: string; label: string }

export class PlaybackError extends Error {
  constructor(public code: ErrorCode, message: string) { super(message) }
}

export function detectKind(src: string, hint: SourceType = 'auto'): SourceKind {
  if (hint === 'hls') return 'hls'
  if (hint === 'dash') return 'dash'
  if (hint === 'mp4') return 'native'
  let path = src
  try { path = new URL(src, 'http://x/').pathname } catch { /* keep raw */ }
  const p = path.toLowerCase()
  if (p.endsWith('.m3u8')) return 'hls'
  if (p.endsWith('.mpd')) return 'dash'
  return 'native'
}

export function describeMediaError(err: MediaError | null): PlaybackError {
  switch (err?.code) {
    case 1: return new PlaybackError('unknown', 'Playback was interrupted.')
    case 2: return new PlaybackError('network', 'A network error interrupted the video. Check your connection and try again.')
    case 3: return new PlaybackError('media', 'The video could not be decoded. The file may be corrupted or use an unsupported codec.')
    case 4: return new PlaybackError('unavailable', 'This video could not be loaded. The file may be missing, the link may have expired, or the format is not supported by your browser.')
    default: return new PlaybackError('unknown', 'Something went wrong while playing this video.')
  }
}

export interface EngineEvents {
  onLevels(levels: Level[]): void
  onLevelChange(id: string): void
  onError(e: PlaybackError): void
}

/** Wraps native playback, hls.js and Shaka behind one small interface. Libraries load lazily. */
export class PlaybackEngine {
  private hls?: Hls
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private shaka?: any
  private kind: SourceKind = 'native'
  private token = 0

  constructor(private video: HTMLVideoElement, private ev: EngineEvents) {}

  async load(src: string, type: SourceType | undefined, startTime = 0): Promise<void> {
    const my = ++this.token
    this.teardown()
    const url = safeUrl(src)
    if (!url) return this.ev.onError(new PlaybackError('invalid-url', 'The video address is not valid. Only http(s) links are supported.'))
    this.kind = detectKind(url, type)
    const v = this.video
    try {
      if (this.kind === 'native') {
        v.src = url
        if (startTime > 0) v.addEventListener('loadedmetadata', () => { v.currentTime = startTime }, { once: true })
      } else if (this.kind === 'hls') {
        await this.loadHls(url, startTime, my)
      } else {
        await this.loadDash(url, startTime, my)
      }
    } catch (e) {
      if (my !== this.token) return
      this.ev.onError(e instanceof PlaybackError ? e : new PlaybackError('unavailable', 'This stream could not be loaded. It may be unavailable or in an unsupported format.'))
    }
  }

  private async loadHls(url: string, startTime: number, my: number) {
    const v = this.video
    const { default: HlsLib } = await import('hls.js')
    if (my !== this.token) return
    if (HlsLib.isSupported()) {
      const hls = new HlsLib({ startPosition: startTime > 0 ? startTime : -1 })
      this.hls = hls
      let netRetries = 0, mediaRetried = false
      hls.on(HlsLib.Events.MANIFEST_PARSED, (_e, data) => {
        const levels = data.levels
          .map((l, i) => ({ i, h: l.height }))
          .sort((a, b) => b.h - a.h)
          .map(({ i, h }) => ({ id: String(i), label: h ? `${h}p` : `Level ${i + 1}` }))
        this.ev.onLevels(levels.length > 1 ? [{ id: 'auto', label: 'Auto' }, ...levels] : [])
      })
      hls.on(HlsLib.Events.LEVEL_SWITCHED, () => this.ev.onLevelChange(hls.autoLevelEnabled ? 'auto' : String(hls.currentLevel)))
      hls.on(HlsLib.Events.ERROR, (_e, d) => {
        if (!d.fatal) return
        if (d.type === HlsLib.ErrorTypes.NETWORK_ERROR) {
          const missing = d.response?.code === 404 || d.response?.code === 403
          if (!missing && netRetries++ < 2) return hls.startLoad()
          this.ev.onError(new PlaybackError(missing ? 'unavailable' : 'network', missing ? 'This stream is unavailable. The link may have expired or the file is missing.' : 'A network error interrupted the stream. Check your connection and try again.'))
        } else if (d.type === HlsLib.ErrorTypes.MEDIA_ERROR && !mediaRetried) {
          mediaRetried = true; hls.recoverMediaError()
        } else {
          this.ev.onError(new PlaybackError('media', 'The stream could not be played. It may use an unsupported codec.'))
        }
      })
      hls.loadSource(url)
      hls.attachMedia(v)
    } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = url
      if (startTime > 0) v.addEventListener('loadedmetadata', () => { v.currentTime = startTime }, { once: true })
    } else {
      throw new PlaybackError('unsupported', 'This browser cannot play HLS streams.')
    }
  }

  private async loadDash(url: string, startTime: number, my: number) {
    const { default: shaka } = await import('shaka-player/dist/shaka-player.compiled.js')
    if (my !== this.token) return
    shaka.polyfill.installAll()
    if (!shaka.Player.isBrowserSupported()) throw new PlaybackError('unsupported', 'This browser cannot play MPEG-DASH streams.')
    const player = new shaka.Player()
    this.shaka = player
    await player.attach(this.video)
    if (my !== this.token) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    player.addEventListener('error', (e: any) => {
      const code = e.detail?.code as number | undefined
      const net = code !== undefined && code >= 1000 && code < 2000
      this.ev.onError(new PlaybackError(net ? 'network' : 'media', net ? 'The stream could not be reached. It may be unavailable or the link may have expired.' : 'The stream could not be played.'))
    })
    await player.load(url, startTime > 0 ? startTime : null)
    const heights = [...new Set<number>(player.getVariantTracks().map((t: { height: number | null }) => t.height ?? 0))].filter(Boolean).sort((a, b) => b - a)
    this.ev.onLevels(heights.length > 1 ? [{ id: 'auto', label: 'Auto' }, ...heights.map((h) => ({ id: String(h), label: `${h}p` }))] : [])
    player.addEventListener('adaptation', () => {
      this.ev.onLevelChange(player.getConfiguration().abr.enabled ? 'auto' : String(player.getVariantTracks().find((t: { active: boolean }) => t.active)?.height ?? 'auto'))
    })
  }

  /** Adaptive level switch (HLS/DASH). 'auto' re-enables ABR. */
  setLevel(id: string) {
    if (this.hls) {
      this.hls.currentLevel = id === 'auto' ? -1 : Number(id)
      this.ev.onLevelChange(id)
    } else if (this.shaka) {
      if (id === 'auto') this.shaka.configure({ abr: { enabled: true } })
      else {
        const h = Number(id)
        const tracks = (this.shaka.getVariantTracks() as { height: number; bandwidth: number }[]).filter((t) => t.height === h).sort((a, b) => b.bandwidth - a.bandwidth)
        if (tracks[0]) { this.shaka.configure({ abr: { enabled: false } }); this.shaka.selectVariantTrack(tracks[0], true) }
      }
      this.ev.onLevelChange(id)
    }
  }

  private teardown() {
    this.hls?.destroy(); this.hls = undefined
    this.shaka?.destroy().catch(() => {}); this.shaka = undefined
    this.video.removeAttribute('src')
    this.video.load()
  }

  destroy() { this.token++; this.teardown() }
}
