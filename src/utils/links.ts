export type LinkResult = { ok: true; link?: string } | { ok: false }

/**
 * Cleans what was typed into an activity's link field (for example a Google Maps address).
 * Empty means "no link". A missing scheme gets https://. Only http(s) addresses are accepted, so a link can never run code.
 */
export function parseLink(raw: string): LinkResult {
  const text = raw.trim()
  if (!text) return { ok: true }
  if (/\s/.test(text)) return { ok: false }
  const otherScheme = /^[a-z][a-z0-9+.-]*:(?!\d|\/\/)/i.test(text) || (/^[a-z][a-z0-9+.-]*:\/\//i.test(text) && !/^https?:\/\//i.test(text))
  if (otherScheme) return { ok: false } // javascript:, data:, file:, ftp:, mailto: ...
  const candidate = /^https?:\/\//i.test(text) ? text : `https://${text}`
  try {
    const u = new URL(candidate)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false }
    if (!u.hostname.includes('.')) return { ok: false }
    return { ok: true, link: u.href }
  } catch { return { ok: false } }
}

/** A stored link is only ever opened if it is a valid web address. */
export const safeLink = (link: string | undefined): string | undefined => {
  if (!link) return undefined
  const r = parseLink(link)
  return r.ok ? r.link : undefined
}
