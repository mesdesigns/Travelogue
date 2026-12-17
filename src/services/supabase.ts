import { loadJSON, saveJSON, STORAGE_KEYS } from '@/utils/storage'
import { cloud } from './config'
import { parseSnapshot, type SyncSnapshot } from '@/utils/syncMerge'
import type { Trip } from '@/types'

/** Thin fetch client for Supabase Auth + one table (no SDK: keeps the bundle small). */
export class CloudError extends Error {
  constructor(
    public code: 'unreachable' | 'credentials' | 'confirm-email' | 'conflict' | 'invite-invalid' | 'own-invite' | 'already-linked' | 'unknown',
    message?: string,
  ) { super(message ?? code) }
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

/** Calls a Postgres function from supabase/schema.sql. Its `raise exception 'code'` arrives as the error message. */
async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const s = await freshSession()
  const res = await call(`/rest/v1/rpc/${name}`, { method: 'POST', headers: headers(s.access_token), body: JSON.stringify(args) })
  if (res.status === 401) throw new CloudError('credentials')
  if (res.status >= 500) throw new CloudError('unreachable')
  const body = await res.json().catch(() => null)
  if (res.ok) return body as T
  const msg = String((body as { message?: string } | null)?.message ?? '')
  if (msg === 'invite-invalid' || msg === 'own-invite' || msg === 'already-linked') throw new CloudError(msg)
  if (msg === 'not-signed-in') throw new CloudError('credentials')
  throw new CloudError('unknown', msg || String(res.status))
}

export interface RemotePartner { status: 'joined' | 'waiting' | 'none'; name?: string }
export const createPartnerInvite = () => rpc<string>('create_partner_invite')
export const acceptPartnerInvite = (code: string) => rpc<string>('accept_partner_invite', { invite_code: code })
export const getPartnerRemote = () => rpc<RemotePartner>('get_partner')
export const removePartnerRemote = () => rpc<null>('remove_partner')

/** Deletes the account on the server (and with it the synced data, invites and partner link), then forgets the session. */
export async function deleteAccountRemote(): Promise<void> {
  await rpc<null>('delete_my_account')
  clearSession()
}

/** Ends the session on the server where possible; this device always forgets it, so signing out never fails. */
export async function signOutRemote(): Promise<void> {
  const s = readSession()
  clearSession()
  if (!s) return
  try { await fetch(`${cloud.url}/auth/v1/logout?scope=local`, { method: 'POST', headers: headers(s.access_token) }) } catch { /* offline: the token simply expires */ }
}

// ---- Shared trips (table shared_trips, see supabase/schema.sql) ----
const SHARED = '/rest/v1/shared_trips'
export interface SharedRow { trip_id: string; data: unknown; rev: number; deleted: boolean }

export async function fetchSharedTrips(): Promise<SharedRow[]> {
  const s = await freshSession()
  const res = await call(`${SHARED}?select=trip_id,data,rev,deleted`, { headers: headers(s.access_token) })
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
  const rows = await res.json()
  return Array.isArray(rows) ? rows : []
}

/** First upload of a trip. Throws 'conflict' when a row with this id already exists. */
export async function insertSharedTrip(trip: Trip): Promise<void> {
  const s = await freshSession()
  const res = await call(SHARED, { method: 'POST', headers: { ...headers(s.access_token), Prefer: 'return=minimal' }, body: JSON.stringify({ trip_id: trip.id, data: trip, rev: 1 }) })
  if (res.status === 409) throw new CloudError('conflict')
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
}

/** Compare-and-swap write on `rev`: throws 'conflict' when the partner wrote first (or the row is gone). */
export async function updateSharedTrip(id: string, rev: number, patch: { data?: Trip; deleted: boolean }): Promise<void> {
  const s = await freshSession()
  const res = await call(`${SHARED}?trip_id=eq.${encodeURIComponent(id)}&rev=eq.${rev}`, {
    method: 'PATCH', headers: { ...headers(s.access_token), Prefer: 'return=representation' }, body: JSON.stringify({ ...patch, rev: rev + 1 }),
  })
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
  if (((await res.json()) as unknown[]).length === 0) throw new CloudError('conflict')
}
