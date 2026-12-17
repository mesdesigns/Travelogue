import { loadJSON, saveJSON, STORAGE_KEYS } from '@/utils/storage'
import { cloud } from './config'
import { parseSnapshot, type SyncSnapshot } from '@/utils/syncMerge'

/** Thin fetch client for Supabase Auth + one table (no SDK: keeps the bundle small). */
export class CloudError extends Error {
  constructor(public code: 'unreachable' | 'credentials' | 'confirm-email' | 'conflict' | 'unknown', message?: string) { super(message ?? code) }
}

interface Session { access_token: string; refresh_token: string; expires_at: number; user_id: string; email: string }

const headers = (token?: string): Record<string, string> => ({
  apikey: cloud.anonKey, 'Content-Type': 'application/json', Authorization: `Bearer ${token ?? cloud.anonKey}`,
})

async function call(path: string, init: RequestInit): Promise<Response> {
  try { return await fetch(`${cloud.url}${path}`, init) } catch { throw new CloudError('unreachable') }
}

const readSession = () => loadJSON<Session | null>(STORAGE_KEYS.session, null)
export function clearSession() { try { localStorage.removeItem(STORAGE_KEYS.session) } catch { /* ignore */ } }

function toSession(body: { access_token?: string; refresh_token?: string; expires_in?: number; user?: { id: string; email?: string } }): Session | null {
  if (!body.access_token || !body.refresh_token || !body.user?.id) return null
  return {
    access_token: body.access_token, refresh_token: body.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + (body.expires_in ?? 3600), user_id: body.user.id, email: body.user.email ?? '',
  }
}
function persist(s: Session) {
  if (!saveJSON(STORAGE_KEYS.session, s)) throw new CloudError('unknown', 'storage-full')
}

/** Signs in; when the email has no account yet, creates one (the sign-in screen doubles as registration). */
export async function signInOrUp(email: string, password: string): Promise<string> {
  const login = await call('/auth/v1/token?grant_type=password', { method: 'POST', headers: headers(), body: JSON.stringify({ email, password }) })
  if (login.ok) {
    const s = toSession(await login.json()); if (!s) throw new CloudError('unknown')
    persist(s); return s.email || email
  }
  if (login.status >= 500) throw new CloudError('unreachable')
  const signup = await call('/auth/v1/signup', { method: 'POST', headers: headers(), body: JSON.stringify({ email, password }) })
  const body = await signup.json().catch(() => ({}))
  if (signup.ok) {
    const s = toSession(body)
    if (!s) throw new CloudError('confirm-email') // the project requires confirming the address first
    persist(s); return s.email || email
  }
  const code = String(body.error_code ?? body.code ?? '')
  if (code === 'user_already_exists' || code === 'email_exists' || /already/i.test(String(body.msg ?? body.message ?? ''))) throw new CloudError('credentials')
  if (signup.status >= 500) throw new CloudError('unreachable')
  throw new CloudError('unknown', String(body.msg ?? body.message ?? signup.status))
}

let refreshing: Promise<Session> | null = null
async function freshSession(): Promise<Session> {
  const s = readSession()
  if (!s) throw new CloudError('credentials')
  if (s.expires_at - 60 > Date.now() / 1000) return s
  refreshing ??= (async () => {
    const res = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: headers(), body: JSON.stringify({ refresh_token: s.refresh_token }) })
    if (res.status >= 500) throw new CloudError('unreachable')
    const next = res.ok ? toSession(await res.json()) : null
    if (!next) throw new CloudError('credentials') // refresh token revoked or expired: the person has to sign in again
    persist(next)
    return next
  })().finally(() => { refreshing = null })
  return refreshing
}

export const hasSession = () => readSession() !== null

const TABLE = '/rest/v1/travelogue_data'

export interface Remote { snapshot: SyncSnapshot; rev: number }

export async function fetchRemote(): Promise<Remote | null> {
  const s = await freshSession()
  const res = await call(`${TABLE}?select=data,rev&user_id=eq.${s.user_id}`, { headers: headers(s.access_token) })
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
  const rows = (await res.json()) as { data: unknown; rev: number }[]
  return rows[0] ? { snapshot: parseSnapshot(rows[0].data), rev: rows[0].rev } : null
}

/** Writes only if nobody else wrote since `rev` was read (compare-and-swap). Throws 'conflict' otherwise. */
export async function pushRemote(snapshot: SyncSnapshot, rev: number | null): Promise<void> {
  const s = await freshSession()
  const res = rev === null
    ? await call(TABLE, { method: 'POST', headers: { ...headers(s.access_token), Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: s.user_id, data: snapshot, rev: 1 }) })
    : await call(`${TABLE}?user_id=eq.${s.user_id}&rev=eq.${rev}`, {
      method: 'PATCH', headers: { ...headers(s.access_token), Prefer: 'return=representation' }, body: JSON.stringify({ data: snapshot, rev: rev + 1 }),
    })
  if (res.status === 409) throw new CloudError('conflict')
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
  if (rev !== null && ((await res.json()) as unknown[]).length === 0) throw new CloudError('conflict')
}

export async function deleteRemote(): Promise<void> {
  const s = await freshSession()
  const res = await call(`${TABLE}?user_id=eq.${s.user_id}`, { method: 'DELETE', headers: headers(s.access_token) })
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
}
