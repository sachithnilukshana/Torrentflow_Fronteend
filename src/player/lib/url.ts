export interface SafeUrlOptions {
  /** Hostnames (or host:port) permitted besides the page's own origin. "*" allows any host. Undefined = no restriction. */
  allowedHosts?: string[]
  base?: string
}

/** Returns a normalized http(s) URL, or null if it is malformed, uses another scheme, embeds credentials, or is on a disallowed host. */
export function safeUrl(raw: string | null | undefined, opts: SafeUrlOptions = {}): string | null {
  if (!raw || raw.length > 2048) return null
  const base = opts.base ?? (typeof location !== 'undefined' ? location.href : 'http://localhost/')
  let u: URL
  try { u = new URL(raw, base) } catch { return null }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  if (u.username || u.password) return null
  const hosts = opts.allowedHosts
  if (hosts && !(u.host === new URL(base).host || hosts.includes('*') || hosts.includes(u.host) || hosts.includes(u.hostname))) return null
  return u.href
}
