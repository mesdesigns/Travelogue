/**
 * The server address as a short label that fits a small box: no scheme and no path, and a long host keeps what identifies
 * it: the start of the project name and the whole domain ("abcd…supabase.co"). Hosts without a project part are cut in the middle.
 */
export function shortServer(raw: string, max = 18): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  let host: string
  try { host = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).host } catch { host = trimmed.replace(/^[a-z][a-z\d+.-]*:\/\//i, '').split(/[/?#]/)[0] }
  if (host.length <= max) return host
  const labels = host.split('.')
  if (labels.length >= 3) {
    const domain = labels.slice(-2).join('.')
    const room = max - domain.length - 1
    if (room >= 3) return `${labels.slice(0, -2).join('.').slice(0, room)}…${domain}`
  }
  const tail = Math.floor((max - 1) / 2)
  return `${host.slice(0, max - 1 - tail)}…${host.slice(-tail)}`
}
