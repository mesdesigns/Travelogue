import { loadJSON, saveJSON, STORAGE_KEYS } from '@/utils/storage'
import { cloud } from './config'
import { emptySnapshot, parseSnapshot, type SyncSnapshot } from '@/utils/syncMerge'
import type { Trip } from '@/types'

/** Thin fetch client for Supabase Auth + one table (no SDK: keeps the bundle small). */
export class CloudError extends Error {
  constructor(
    public code: 'unreachable' | 'credentials' | 'confirm-email' | 'conflict' | 'invite-invalid' | 'own-invite' | 'already-linked' | 'unavailable' | 'unknown',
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
export function clearSession() { seen.clear(); try { localStorage.removeItem(STORAGE_KEYS.session) } catch { /* ignore */ } }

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
  if (login.status >= 500 || login.status === 429) throw new CloudError('unreachable') // server trouble or rate limit: not a reason to try creating an account
  const loginBody = await login.json().catch(() => ({}))
  if (loginBody.error_code === 'email_not_confirmed') throw new CloudError('confirm-email')
  const signup = await call('/auth/v1/signup', { method: 'POST', headers: headers(), body: JSON.stringify({ email, password }) })
  const body = await signup.json().catch(() => ({}))
  if (signup.ok) {
    const s = toSession(body)
    if (!s) throw new CloudError('confirm-email') // the project requires confirming the address first
    persist(s); return s.email || email
  }
  const code = String(body.error_code ?? body.code ?? '')
  if (code === 'user_already_exists' || code === 'email_exists' || /already/i.test(String(body.msg ?? body.message ?? ''))) throw new CloudError('credentials')
  if (signup.status >= 500 || signup.status === 429) throw new CloudError('unreachable')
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

/**
 * What this app run already holds of the server's rows, so an idle sync round only asks for revision numbers instead of
 * downloading every trip and photo again. The write time is part of the key: a row that was deleted and written again
 * starts over at revision 1. Memory only, and without a write time nothing is remembered.
 */
const seen = new Map<string, { key: string; json: string }>()
interface Head { rev: number; updated_at?: string }
const versionOf = (h: Head) => (h.updated_at ? `${h.rev} ${h.updated_at}` : null)
function remember(id: string, head: Head | undefined, data: unknown) {
  const key = head ? versionOf(head) : null
  if (key) seen.set(id, { key, json: JSON.stringify(data) })
  else seen.delete(id)
}
function recall(id: string, head: Head): { data: unknown } | null {
  const hit = seen.get(id)
  return hit && hit.key === versionOf(head) ? { data: JSON.parse(hit.json) } : null
}

/** Size cap of one account's synced data (the database refuses more, see supabase/schema.sql). */
export const CLOUD_LIMIT_BYTES = 8_000_000

export async function fetchRemote(): Promise<Remote | null> {
  const s = await freshSession()
  const read = async (select: string) => {
    const res = await call(`${TABLE}?select=${select}&user_id=eq.${s.user_id}`, { headers: headers(s.access_token) })
    if (res.status === 401) throw new CloudError('credentials')
    if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
    return (await res.json()) as (Head & { data?: unknown })[]
  }
  const [head] = await read('rev,updated_at')
  if (!head) return null
  const known = recall(s.user_id, head)
  if (known) return { snapshot: parseSnapshot(known.data), rev: head.rev }
  const [row] = await read('data,rev,updated_at')
  if (!row) return null
  remember(s.user_id, row, row.data)
  return { snapshot: parseSnapshot(row.data), rev: row.rev }
}

/** What the server holds for this account, for the Cloud data screen. Counts are read from the synced copy itself. */
export interface CloudSummary {
  hasData: boolean
  rev: number
  updatedAt: string | null
  bytes: number
  trips: number
  booklets: number
  poolIdeas: number
  settings: number
  sharedTrips: number
}
export async function fetchCloudSummary(): Promise<CloudSummary> {
  const s = await freshSession()
  const res = await call(`${TABLE}?select=data,rev,updated_at&user_id=eq.${s.user_id}`, { headers: headers(s.access_token) })
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
  const rows = (await res.json()) as { data: unknown; rev: number; updated_at?: string }[]
  const shared = await fetchSharedTrips().catch(() => [])
  const live = shared.filter((r) => !r.deleted)
  const sharedTrips = live.length
  const sharedBooklets = live.filter((r) => (r.data as { booklet?: unknown } | null)?.booklet).length
  if (!rows[0]) return { hasData: false, rev: 0, updatedAt: null, bytes: 0, trips: 0, booklets: sharedBooklets, poolIdeas: 0, settings: 0, sharedTrips }
  const snap = parseSnapshot(rows[0].data)
  return {
    hasData: true, rev: rows[0].rev, updatedAt: rows[0].updated_at ?? null, bytes: new Blob([JSON.stringify(rows[0].data)]).size,
    trips: snap.trips.length, booklets: snap.trips.filter((t) => t.booklet).length + sharedBooklets, poolIdeas: snap.pool.length,
    settings: Object.keys(snap.settings.values).length, sharedTrips,
  }
}

/** Everything of yours on the server as one snapshot, for the download: the personal copy plus the trips shared with your partner. */
export async function fetchCloudCopy(): Promise<SyncSnapshot | null> {
  const mine = (await fetchRemote())?.snapshot ?? null
  const rows = await fetchSharedTrips().catch((e) => { if (e instanceof CloudError && e.code === 'unavailable') return []; throw e }) // never a silently partial copy
  const shared = parseSnapshot({ trips: rows.filter((r) => !r.deleted).map((r) => r.data) }).trips
  if (!shared.length) return mine
  const base = mine ?? emptySnapshot()
  const ids = new Set(shared.map((t) => t.id))
  return { ...base, trips: [...base.trips.filter((t) => !ids.has(t.id)), ...shared.map((t) => ({ ...t, shared: undefined, todos: t.todosShared ? t.todos : base.privateTodos[t.id]?.todos ?? [] }))] }
}

/** Removes this account's synced copy. The account, this device's data and other devices' data stay. */
export async function deleteCloudData(): Promise<void> {
  const s = await freshSession()
  await deleteOwnPhotos(s.user_id)
  const res = await call(`${TABLE}?user_id=eq.${s.user_id}`, { method: 'DELETE', headers: { ...headers(s.access_token), Prefer: 'return=minimal' } })
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
}

/** Writes only if nobody else wrote since `rev` was read (compare-and-swap). Throws 'conflict' otherwise. */
export async function pushRemote(snapshot: SyncSnapshot, rev: number | null): Promise<void> {
  const s = await freshSession()
  const res = rev === null
    ? await call(TABLE, { method: 'POST', headers: { ...headers(s.access_token), Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: s.user_id, data: snapshot, rev: 1 }) })
    : await call(`${TABLE}?user_id=eq.${s.user_id}&rev=eq.${rev}&select=rev,updated_at`, {
      method: 'PATCH', headers: { ...headers(s.access_token), Prefer: 'return=representation' }, body: JSON.stringify({ data: snapshot, rev: rev + 1 }),
    })
  if (res.status === 409) throw new CloudError('conflict')
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
  if (rev === null) return
  const written = (await res.json()) as Head[]
  if (written.length === 0) throw new CloudError('conflict')
  remember(s.user_id, written[0], snapshot)
}

/** Calls a Postgres function from supabase/schema.sql. Its `raise exception 'code'` arrives as the error message. */
async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const s = await freshSession()
  const res = await call(`/rest/v1/rpc/${name}`, { method: 'POST', headers: headers(s.access_token), body: JSON.stringify(args) })
  if (res.status === 401) throw new CloudError('credentials')
  if (res.status >= 500) throw new CloudError('unreachable')
  if (res.status === 404) throw new CloudError('unavailable', name) // the function is not in the project's database: schema.sql was not (fully) run
  const body = await res.json().catch(() => null)
  if (res.ok) return body as T
  const msg = String((body as { message?: string } | null)?.message ?? '')
  if (msg === 'invite-invalid' || msg === 'own-invite' || msg === 'already-linked') throw new CloudError(msg)
  if (msg === 'not-signed-in') throw new CloudError('credentials')
  throw new CloudError('unknown', msg || String(res.status))
}

export interface RemotePartner { status: 'joined' | 'waiting' | 'none'; name?: string; avatar?: string | null }
export const createPartnerInvite = () => rpc<string>('create_partner_invite')
export const acceptPartnerInvite = (code: string) => rpc<string>('accept_partner_invite', { invite_code: code })
export const getPartnerRemote = () => rpc<RemotePartner>('get_partner')
export const removePartnerRemote = () => rpc<null>('remove_partner')

/** Stores the profile picture where the travel partner's lookup reads it (null removes it). Throws on any failure. */
export const setPictureRemote = (image: string | null) => rpc<null>('set_my_picture', { p_image: image })

/** Deletes the account on the server (and with it the synced data, invites and partner link), then forgets the session. */
export async function deleteAccountRemote(): Promise<void> {
  await rpc<null>('delete_my_account')
  clearSession()
}

/** Stores the display name on the account (user metadata), where the partner lookup reads it. Throws on any failure. */
export async function setDisplayNameRemote(name: string): Promise<void> {
  const s = await freshSession()
  const res = await call('/auth/v1/user', { method: 'PUT', headers: headers(s.access_token), body: JSON.stringify({ data: { display_name: name } }) })
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
}

/**
 * Ends every session of this account on the server (all devices), then forgets the session here.
 * Unlike a normal sign-out this needs the server: it throws when the request did not work, and this device stays signed in.
 */
export async function signOutEverywhereRemote(): Promise<void> {
  const s = await freshSession()
  const res = await call('/auth/v1/logout?scope=global', { method: 'POST', headers: headers(s.access_token) })
  if (res.status >= 500) throw new CloudError('unreachable')
  if (!res.ok && res.status !== 401) throw new CloudError('unknown', String(res.status)) // 401: already ended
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
  const read = async (query: string) => {
    const res = await call(`${SHARED}?${query}`, { headers: headers(s.access_token) })
    if (res.status === 401) throw new CloudError('credentials')
    if (res.status === 404) throw new CloudError('unavailable', 'shared_trips')
    if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
    const rows = await res.json()
    return (Array.isArray(rows) ? rows : []) as (SharedRow & Head)[]
  }
  const cacheId = (id: string) => `${s.user_id}/${id}`
  const heads = await read('select=trip_id,rev,deleted,updated_at')
  const changed = heads.filter((h) => !recall(cacheId(h.trip_id), h)).map((h) => encodeURIComponent(`"${h.trip_id}"`))
  const fresh = new Map(changed.length ? (await read(`select=trip_id,data,rev,deleted,updated_at&trip_id=in.(${changed.join(',')})`)).map((r) => [r.trip_id, r]) : [])
  const rows: SharedRow[] = []
  for (const head of heads) {
    const row = fresh.get(head.trip_id)
    if (row) remember(cacheId(head.trip_id), row, row.data)
    const known = row ?? recall(cacheId(head.trip_id), head)
    if (known) rows.push({ trip_id: head.trip_id, data: known.data, rev: row?.rev ?? head.rev, deleted: row?.deleted ?? head.deleted })
    // else: it vanished between the two requests (sharing ended), exactly as if it had not been listed
  }
  return rows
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
  const res = await call(`${SHARED}?trip_id=eq.${encodeURIComponent(id)}&rev=eq.${rev}&select=rev,updated_at`, {
    method: 'PATCH', headers: { ...headers(s.access_token), Prefer: 'return=representation' }, body: JSON.stringify({ ...patch, rev: rev + 1 }),
  })
  if (res.status === 401) throw new CloudError('credentials')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
  const written = (await res.json()) as Head[]
  if (written.length === 0) throw new CloudError('conflict')
  if (patch.data) remember(`${s.user_id}/${id}`, written[0], patch.data)
}

// ---- Activity photos (table activity_photos, see supabase/schema.sql). One row per photo and owner; a delete empties the row. ----
const PHOTOS = '/rest/v1/activity_photos'
const PAGE = 1000 // the API's default row limit
export interface PhotoHead { id: string; trip_id: string; activity_id: string; added_at: number; deleted: boolean }

async function photoCall(query: string, init: RequestInit & { prefer?: string } = {}): Promise<Response> {
  const s = await freshSession()
  const { prefer, ...rest } = init
  const res = await call(`${PHOTOS}${query}`, { ...rest, headers: { ...headers(s.access_token), ...(prefer ? { Prefer: prefer } : {}) } })
  if (res.status === 401) throw new CloudError('credentials')
  if (res.status === 404) throw new CloudError('unavailable', 'activity_photos')
  if (res.status === 409) throw new CloudError('conflict')
  if (!res.ok) throw new CloudError(res.status >= 500 ? 'unreachable' : 'unknown', String(res.status))
  return res
}

/** Everything visible to this account, without the pictures themselves. */
export async function fetchPhotoHeads(): Promise<PhotoHead[]> {
  const all: PhotoHead[] = []
  for (let offset = 0; ; offset += PAGE) {
    const rows = await (await photoCall(`?select=id,trip_id,activity_id,added_at,deleted&order=id,owner&limit=${PAGE}&offset=${offset}`)).json()
    if (!Array.isArray(rows)) return all
    all.push(...(rows as PhotoHead[]).filter((r) => r && typeof r.id === 'string' && typeof r.activity_id === 'string'))
    if (rows.length < PAGE) return all
  }
}
const idList = (ids: string[]) => ids.map((id) => encodeURIComponent(`"${id}"`)).join(',')
export async function fetchPhotoData(ids: string[]): Promise<Map<string, string>> {
  const rows = (await (await photoCall(`?select=id,data&deleted=is.false&id=in.(${idList(ids)})`)).json()) as { id: string; data: unknown }[]
  return new Map(rows.flatMap((r) => (typeof r.data === 'string' && r.data.startsWith('data:image/') ? [[r.id, r.data] as const] : [])))
}
export async function insertPhoto(p: { id: string; tripId: string; activityId: string; addedAt: number; data: string }): Promise<void> {
  await photoCall('', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify({ id: p.id, trip_id: p.tripId, activity_id: p.activityId, added_at: p.addedAt, data: p.data }) })
}
/** Deletes a photo for everyone who can see it: the picture is emptied, the row stays as a marker. */
export async function deletePhotoRemote(id: string): Promise<void> {
  await photoCall(`?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', prefer: 'return=minimal', body: JSON.stringify({ deleted: true, data: null }) })
}
/** "Delete cloud data": removes this account's own photo rows. A project without the table has none. */
async function deleteOwnPhotos(userId: string): Promise<void> {
  try { await photoCall(`?owner=eq.${userId}`, { method: 'DELETE', prefer: 'return=minimal' }) }
  catch (e) { if (!(e instanceof CloudError && e.code === 'unavailable')) throw e }
}
