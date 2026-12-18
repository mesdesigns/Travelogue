import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { syncOnce } from '@/services/sync'
import { signInOrUp } from '@/services/supabase'
import { useTripsStore } from '@/stores/trips'

// A tiny fake of the Supabase pieces we use: password auth + one table with the rev compare-and-swap.
let row: { data: unknown; rev: number } | null
let users: Record<string, string>
let partnerSchema = true // false: the Supabase project never got the partner part of supabase/schema.sql
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
function fakeFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const url = new URL(String(input))
  const body = init.body ? JSON.parse(String(init.body)) : {}
  if (url.pathname === '/auth/v1/token') {
    return Promise.resolve(users[body.email] === body.password
      ? json({ access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: body.email } })
      : json({ error_code: 'invalid_credentials' }, 400))
  }
  if (url.pathname === '/auth/v1/signup') {
    if (users[body.email]) return Promise.resolve(json({ error_code: 'user_already_exists' }, 422))
    users[body.email] = body.password
    return Promise.resolve(json({ access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: body.email } }))
  }
  if (!partnerSchema && (url.pathname.includes('/rpc/') || url.pathname.includes('shared_trips'))) {
    return Promise.resolve(json({ code: 'PGRST202', message: 'Could not find the function in the schema cache' }, 404))
  }
  if (url.pathname === '/rest/v1/rpc/get_partner') return Promise.resolve(json({ status: 'none' }))
  if (init.method === 'POST') { if (row) return Promise.resolve(json({}, 409)); row = { data: body.data, rev: 1 }; return Promise.resolve(json(null, 201)) }
  if (init.method === 'PATCH') {
    const want = Number(url.searchParams.get('rev')!.replace('eq.', ''))
    if (!row || row.rev !== want) return Promise.resolve(json([]))
    row = { data: body.data, rev: body.rev }
    return Promise.resolve(json([row]))
  }
  return Promise.resolve(json(row ? [row] : []))
}

/** Pretend to be another phone: empty storage, fresh stores. */
function newDevice() { localStorage.clear(); setActivePinia(createPinia()); return useTripsStore() }

beforeEach(() => { row = null; users = {}; partnerSchema = true; vi.stubGlobal('fetch', vi.fn(fakeFetch)) })

describe('sync between two devices', () => {
  it('still syncs personal data when the partner tables are missing on the server', async () => {
    partnerSchema = false
    const a = newDevice()
    await signInOrUp('me@x.de', 'pw')
    a.addTrip({ destination: 'Paris', start: '2027-01-01', end: '2027-01-03', colorIndex: 1 })
    await expect(syncOnce()).resolves.toBeGreaterThan(0)
    expect((row!.data as { trips: unknown[] }).trips).toHaveLength(1)
  })

  it('a trip made on one device appears on the other, and edits go both ways', async () => {
    const a = newDevice()
    await signInOrUp('me@x.de', 'pw')
    const t = a.addTrip({ destination: 'Paris', start: '2027-01-01', end: '2027-01-03', colorIndex: 1 })
    await syncOnce()
    const savedSession = localStorage.getItem('travelogue-v2-session')!

    const b = newDevice()
    localStorage.setItem('travelogue-v2-session', savedSession)
    expect(b.trips).toHaveLength(0)
    await syncOnce()
    expect(b.trips.map((x) => x.destination)).toEqual(['Paris'])

    await new Promise((r) => setTimeout(r, 5))
    b.addTodo(t.id, 'passport')
    await syncOnce()
    expect((row!.data as { trips: { todos: unknown[] }[] }).trips[0].todos).toHaveLength(0) // to-dos stay on the device by default
    b.setTodosShared(t.id, true)
    await syncOnce()
    expect((row!.data as { trips: { todos: unknown[] }[] }).trips[0].todos).toHaveLength(1)
  })

  it('never overwrites a device that has data when the server copy is different (union)', async () => {
    const a = newDevice()
    await signInOrUp('me@x.de', 'pw')
    a.addTrip({ destination: 'Paris', start: '2027-01-01', end: '2027-01-03', colorIndex: 1 })
    await syncOnce()
    const session = localStorage.getItem('travelogue-v2-session')!

    const b = newDevice() // offline-made trip on a second device, then it signs in
    b.addTrip({ destination: 'Rome', start: '2027-02-01', end: '2027-02-03', colorIndex: 2 })
    localStorage.setItem('travelogue-v2-session', session)
    await syncOnce()
    expect(b.trips.map((x) => x.destination).sort()).toEqual(['Paris', 'Rome'])
    expect((row!.data as { trips: unknown[] }).trips).toHaveLength(2)
  })

  it('a delete on one device removes the trip on the other', async () => {
    const a = newDevice()
    await signInOrUp('me@x.de', 'pw')
    const t = a.addTrip({ destination: 'Paris', start: '2027-01-01', end: '2027-01-03', colorIndex: 1 })
    await syncOnce()
    const session = localStorage.getItem('travelogue-v2-session')!
    const aState = localStorage.getItem('travelogue-v2-trips')!

    const b = newDevice(); localStorage.setItem('travelogue-v2-session', session)
    await syncOnce()
    await new Promise((r) => setTimeout(r, 5))
    b.deleteTrip(t.id)
    await syncOnce()

    setActivePinia(createPinia()); localStorage.setItem('travelogue-v2-trips', aState) // back on device A, which still has the trip
    const a2 = useTripsStore(); localStorage.setItem('travelogue-v2-session', session)
    expect(a2.trips).toHaveLength(1)
    await syncOnce()
    expect(a2.trips).toHaveLength(0)
  })

  it('a failed sync leaves local data alone and says so', async () => {
    const a = newDevice()
    await signInOrUp('me@x.de', 'pw')
    a.addTrip({ destination: 'Paris', start: '2027-01-01', end: '2027-01-03', colorIndex: 1 })
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
    await expect(syncOnce()).rejects.toMatchObject({ code: 'unreachable' })
    expect(a.trips).toHaveLength(1)
  })

  it('a wrong password for an existing email is reported, not turned into a second account', async () => {
    users['me@x.de'] = 'right'
    newDevice()
    await expect(signInOrUp('me@x.de', 'wrong')).rejects.toMatchObject({ code: 'credentials' })
  })
})
