/**
 * Public contract of the player. A host application (e.g. TorrentFlow) builds a
 * PlayerConfig — directly or through a SourceAdapter — and hands it to <Player />.
 * The player never talks to any backend itself.
 */
export type SourceType = 'auto' | 'mp4' | 'hls' | 'dash'

/** One explicit rendition (e.g. separate 360p / 720p MP4 files). */
export interface QualityLevel {
  id: string
  label: string
  src: string
  type?: SourceType
}

export interface PlayerSource {
  /** Authorized, browser-playable URL. Relative or absolute http(s). */
  src: string
  /** 'auto' (default) infers from the file extension. */
  type?: SourceType
  /** Optional explicit renditions. HLS/DASH adaptive levels are discovered automatically instead. */
  qualities?: QualityLevel[]
}

export interface SubtitleTrackConfig {
  id: string
  label: string
  /** BCP-47 language tag, e.g. "en". */
  lang: string
  /** WebVTT file URL. Cross-origin files must be served with CORS headers. */
  src: string
  default?: boolean
}

export type ControlName =
  | 'title' | 'logo' | 'skip' | 'volume' | 'speed' | 'quality' | 'subtitles' | 'pip' | 'fullscreen'

export interface TimeRange {
  /** seconds */ start: number
  /** seconds */ end: number
}

export interface PlayerConfig {
  source: PlayerSource
  title?: string
  /** Optional catalogue metadata. The player hides unavailable values. */
  year?: number
  rating?: number
  runtime?: number
  poster?: string
  logo?: string
  /** CSS hex colour, e.g. "#2fb7ff". */
  accent?: string
  subtitles?: SubtitleTrackConfig[]
  /** Try to autoplay. Browsers may force muted playback or block it entirely. */
  autoplay?: boolean
  /** Start position in seconds. */
  startTime?: number
  /** Set a control to false to hide it. Unsupported controls are hidden automatically. */
  controls?: Partial<Record<ControlName, boolean>>
  /** Shows a "Skip intro" button while the playhead is inside this range. */
  skipIntro?: TimeRange
  /** Shows a "Next episode" button; handle it via the onNextEpisode prop. */
  nextEpisode?: { label?: string }
  /** Seconds for skip buttons and arrow keys. Default 10. */
  seekStep?: number
}

export interface SourceRequest {
  /** Host-defined identifier, e.g. a movie or episode id. */
  id: string
  [key: string]: unknown
}

/**
 * Implement this in the host app to supply authorized playback URLs.
 * Typical TorrentFlow implementation: call your backend, receive a short-lived
 * signed URL, and return it inside a PlayerConfig. Reject to signal failure.
 */
export interface SourceAdapter {
  resolve(request: SourceRequest, signal?: AbortSignal): Promise<PlayerConfig>
}

export interface PlayerEvents {
  onNextEpisode?: () => void
  onTimeUpdate?: (currentTime: number, duration: number) => void
  onEnded?: () => void
  onError?: (error: { code: string; message: string }) => void
}
