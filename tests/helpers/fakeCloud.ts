import { vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

/**
 * A small in-memory stand-in for the Supabase pieces the app uses (password auth, user metadata, the per-person data
 * row with its revision counter). It enforces what the real database does: a person only ever sees their own row,
 * and a write only lands when its revision matches. Use `installFakeCloud()` once per test and `newDevice()` to act as
 * another phone (empty storage, fresh stores) for the same or another account.
 */
export interface FakeUser { id: string; email: string; password: string; meta: Record<string, unknown> }
export interface FakeCloud {
  users: FakeUser[]
  rows: Map<string, { data: unknown; rev: number }>
  log: { method: string; path: string }[]
  /** When set, every request fails like a lost connection. */
  offline: boolean
  loggedOut: string[]
  /** Profile pictures the server holds (set_my_picture), by user id. */
  pictures: Map<string, string>
  /** Linked travel partners, both directions: user id -> user id. */
  partners: Map<string, string>
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

export function installFakeCloud(): FakeCloud {
  const cloud: FakeCloud = { users: [], rows: new Map(), log: [], offline: false, loggedOut: [], pictures: new Map(), partners: new Map() }
  let seq = 0
  const userOf = (req: RequestInit): FakeUser | undefined => {
    const auth = (req.headers as Record<string, string> | undefined)?.Authorization ?? ''
    return cloud.users.find((u) => auth === `Bearer tok-${u.id}`)
  }
  const session = (u: FakeUser) => ({ access_token: `tok-${u.id}`, refresh_token: `ref-${u.id}`, expires_in: 3600, user: { id: u.id, email: u.email } })

  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    if (cloud.offline) throw new TypeError('network')
    const url = new URL(String(input))
    const method = init.method ?? 'GET'
    cloud.log.push({ method, path: url.pathname })
    const body = init.body ? JSON.parse(String(init.body)) : {}
    if (url.pathname === '/auth/v1/token') {
      const u = cloud.users.find((x) => x.email === body.email && x.password === body.password)
      return u ? json(session(u)) : json({ error_code: 'invalid_credentials' }, 400)
    }
    if (url.pathname === '/auth/v1/signup') {
      if (cloud.users.some((x) => x.email === body.email)) return json({ error_code: 'user_already_exists' }, 422)
      const u: FakeUser = { id: `u${++seq}`, email: body.email, password: body.password, meta: {} }
      cloud.users.push(u)
      return json(session(u))
    }
    const me = userOf(init)
    if (url.pathname === '/auth/v1/logout') { if (me) cloud.loggedOut.push(`${me.id}:${url.searchParams.get('scope')}`); return json(null, 204) }
    if (!me) return json({ message: 'JWT expired' }, 401)
    if (url.pathname === '/auth/v1/user' && method === 'PUT') { me.meta = { ...me.meta, ...body.data }; return json({ id: me.id }) }
    if (url.pathname === '/rest/v1/rpc/set_my_picture') { if (body.p_image) cloud.pictures.set(me.id, body.p_image); else cloud.pictures.delete(me.id); return json(null, 204) }
    if (url.pathname === '/rest/v1/rpc/get_partner') {
      const other = cloud.users.find((u) => u.id === cloud.partners.get(me.id))
      return json(other ? { status: 'joined', name: String(other.meta.display_name ?? 'Partner'), avatar: cloud.pictures.get(other.id) ?? null } : { status: 'none' })
    }
    if (url.pathname === '/rest/v1/travelogue_data') {
      if (method === 'POST') { if (cloud.rows.has(me.id)) return json({}, 409); cloud.rows.set(me.id, { data: body.data, rev: 1 }); return json(null, 201) }
      if (method === 'PATCH') {
        const want = Number(url.searchParams.get('rev')?.replace('eq.', ''))
        const row = cloud.rows.get(me.id)
        if (!row || row.rev !== want) return json([])
        const next = { data: body.data, rev: body.rev }
        cloud.rows.set(me.id, next)
        return json([next])
      }
      if (method === 'DELETE') { cloud.rows.delete(me.id); return json(null, 204) }
      const row = cloud.rows.get(me.id)
      return json(row ? [row] : [])
    }
    if (url.pathname === '/rest/v1/shared_trips') return json([])
    return json({ message: `unhandled ${method} ${url.pathname}` }, 404)
  }))
  return cloud
}

/** Pretends to be another phone: empty storage and fresh stores. Returns the session of the account this device was signed in with, if any. */
export function newDevice(session?: string) {
  localStorage.clear()
  setActivePinia(createPinia())
  if (session) localStorage.setItem('travelogue-v2-session', session)
}
export const currentSession = () => localStorage.getItem('travelogue-v2-session') ?? ''
