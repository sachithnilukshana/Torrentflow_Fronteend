import type { PlayerConfig, SourceAdapter, SourceRequest } from '../types/player'

/**
 * Generic adapter: GET a JSON document shaped like PlayerConfig from a URL the host builds.
 * The host decides the endpoint, authentication (cookies, headers) and URL signing — the player assumes nothing.
 */
export function createFetchAdapter(opts: { buildUrl: (r: SourceRequest) => string; init?: RequestInit }): SourceAdapter {
  return {
    async resolve(request, signal) {
      const res = await fetch(opts.buildUrl(request), { credentials: 'same-origin', ...opts.init, signal })
      if (res.status === 401 || res.status === 403) throw new Error('You are not authorized to watch this video.')
      if (res.status === 404) throw new Error('This video could not be found.')
      if (!res.ok) throw new Error('The video service is unavailable. Please try again.')
      const cfg = (await res.json()) as PlayerConfig
      if (!cfg || typeof cfg.source?.src !== 'string') throw new Error('The video service returned an invalid response.')
      return cfg
    },
  }
}
