/** Pure helpers for the onboarding form: input normalization and validation. */

export type ServerError = 'serverRequired' | 'serverInvalid'

const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i

/**
 * Turns what a person typed into a clean server origin (+ optional path), or an error code.
 * - trims whitespace, adds https:// when no scheme is given
 * - accepts only http(s), no embedded credentials, a plausible host
 * - drops query, hash and trailing slashes
 */
export function normalizeServer(raw: string): { ok: true; url: string } | { ok: false; error: ServerError } {
  const input = raw.trim()
  if (!input) return { ok: false, error: 'serverRequired' }
  if (/\s/.test(input)) return { ok: false, error: 'serverInvalid' }

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(input)
  // "host:8080" has a colon but no "//": it is a host with a port, not a scheme.
  const candidate = hasScheme ? input : `https://${input}`
  let url: URL
  try { url = new URL(candidate) } catch { return { ok: false, error: 'serverInvalid' } }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, error: 'serverInvalid' }
  if (url.username || url.password) return { ok: false, error: 'serverInvalid' }
  const host = url.hostname
  const isIPv6 = host.startsWith('[') && host.endsWith(']')
  if (!isIPv6 && !HOST.test(host)) return { ok: false, error: 'serverInvalid' }

  const path = url.pathname.replace(/\/+$/, '')
  return { ok: true, url: `${url.origin}${path}` }
}

export interface FormValues { server: string; name: string; password: string }
export type FieldKey = keyof FormValues
export type FormErrors = Partial<Record<FieldKey, 'serverRequired' | 'serverInvalid' | 'nameRequired' | 'passwordRequired'>>

export interface Validated {
  errors: FormErrors
  /** Present only when everything is valid. */
  clean?: FormValues
}

export function validateForm(values: FormValues): Validated {
  const errors: FormErrors = {}
  const server = normalizeServer(values.server)
  if (!server.ok) errors.server = server.error
  const name = values.name.trim()
  if (!name) errors.name = 'nameRequired'
  // Passwords are never trimmed or altered: spaces can be part of one.
  if (values.password.length === 0) errors.password = 'passwordRequired'
  if (Object.keys(errors).length || !server.ok) return { errors }
  return { errors, clean: { server: server.url, name, password: values.password } }
}

/** Order the fields appear in the form: used to focus the first invalid one. */
export const FIELD_ORDER: FieldKey[] = ['server', 'name', 'password']
