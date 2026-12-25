import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'

vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { syncOnce } from '@/services/sync'
import { fetchCloudCopy } from '@/services/supabase'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'

// Fake Supabase: personal rows, get_partner and the shared_trips table with the same rules as supabase/schema.sql
// (both partners read/write, only the owner inserts, compare-and-swap on rev).
interface SRow { trip_id: string; owner: string; data: any; rev: number; deleted: boolean }
let personal: Record<string, { data: unknown; rev: number }>
let shared: SRow[]
let linked: boolean
let failNextPatch: boolean
let tooLarge: string // destination the server refuses to store
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
const who = (init: RequestInit) => String(new Headers(init.headers).get('Authorization')).replace('Bearer tok-', '')

function fakeFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const url = new URL(String(input)); const me = who(init); const body = init.body ? JSON.parse(String(init.body)) : {}
  const other = me === 'ann' ? 'bob' : 'ann'
  if (url.pathname === '/rest/v1/rpc/get_partner') return Promise.resolve(json(linked ? { status: 'joined', name: other } : { status: 'none' }))
  if (url.pathname === '/rest/v1/shared_trips') {
    const visible = () => shared.filter((r) => linked && (r.owner === me || r.owner === other))
    if (!init.method || init.method === 'GET') return Promise.resolve(json(visible()))
    if (init.method === 'POST') {
      if (tooLarge && body.data.destination === tooLarge) return Promise.resolve(json({ code: '23514' }, 400))
      if (shared.some((r) => r.trip_id === body.trip_id)) return Promise.resolve(json({}, 409))
      shared.push({ trip_id: body.trip_id, owner: me, data: body.data, rev: 1, deleted: false }); return Promise.resolve(json(null, 201))
    }
    const id = decodeURIComponent(url.searchParams.get('trip_id')!.slice(3)); const rev = Number(url.searchParams.get('rev')!.slice(3))
    const row = visible().find((r) => r.trip_id === id)
    if (failNextPatch) { failNextPatch = false; return Promise.resolve(json([])) }
    if (!row || row.rev !== rev) return Promise.resolve(json([]))
    Object.assign(row, { ...(body.data ? { data: body.data } : {}), deleted: body.deleted, rev: body.rev })
    return Promise.resolve(json([row]))
  }
  if (url.pathname.startsWith('/rest/v1/travelogue_data')) {
    const mine = personal[me]
    if (!init.method) return Promise.resolve(json(mine ? [mine] : []))
    if (init.method === 'POST') { personal[me] = { data: body.data, rev: 1 }; return Promise.resolve(json(null, 201)) }
    if (!mine || mine.rev !== Number(url.searchParams.get('rev')!.slice(3))) return Promise.resolve(json([]))
    personal[me] = { data: body.data, rev: body.rev }; return Promise.resolve(json([personal[me]]))
  }
  return Promise.resolve(json({}, 404))
}

type Dump = Record<string, string>
const dumps: Record<string, Dump> = {}
let current = ''
async function useDevice(name: string, email: string) {
  await nextTick()
  if (current) dumps[current] = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)!]))
  localStorage.clear()
  for (const [k, v] of Object.entries(dumps[name] ?? {})) localStorage.setItem(k, v)
  if (!dumps[name]) localStorage.setItem('travelogue-v2-session', JSON.stringify({ access_token: `tok-${email}`, refresh_token: 'r', expires_at: 9e9, user_id: email, email }))
  current = name
  setActivePinia(createPinia())
  return { trips: useTripsStore(), settings: useSettingsStore() }
}
const trip = { destination: 'Rome', start: '2027-05-01', end: '2027-05-05', colorIndex: 2 }

beforeEach(() => {
  personal = {}; shared = []; linked = true; failNextPatch = false; tooLarge = ''; current = ''
  for (const k of Object.keys(dumps)) delete dumps[k]
  vi.stubGlobal('fetch', vi.fn(fakeFetch))
})

describe('shared trips between linked partners', () => {
  it('a shared trip reaches the partner, and their edits come back', async () => {
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    ann.trips.setShared(t.id, true)
    await syncOnce()
    expect(shared).toHaveLength(1)
    expect(personal.ann ? (personal.ann.data as any).trips : []).toHaveLength(0) // not in the personal copy

    const bob = await useDevice('bob', 'bob')
    await syncOnce()
    expect(bob.trips.byId(t.id)).toMatchObject({ destination: 'Rome', shared: true })
    expect(bob.settings.state.partner).toEqual({ name: 'ann', avatar: null })
    bob.trips.addActivity(t.id, { title: 'Colosseum', category: 'culture', date: '2027-05-02' })
    await nextTick()
    await syncOnce()

    const ann2 = await useDevice('ann', 'ann')
    await syncOnce()
    expect(ann2.trips.byId(t.id)!.activities.map((a) => a.title)).toEqual(['Colosseum'])
    expect(ann2.trips.trips.filter((x) => x.id === t.id)).toHaveLength(1)
  })

  it('retries when the partner wrote first', async () => {
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    ann.trips.setShared(t.id, true)
    await syncOnce()
    ann.trips.addActivity(t.id, { title: 'Pantheon', category: 'culture', date: '2027-05-03' })
    await nextTick()
    failNextPatch = true
    await syncOnce()
    expect(shared[0].data.activities).toHaveLength(1)
  })

  it('stopping sharing keeps both copies; the partner copy becomes a normal trip', async () => {
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    ann.trips.setShared(t.id, true)
    await syncOnce()
    const bob = await useDevice('bob', 'bob')
    await syncOnce()
    const ann2 = await useDevice('ann', 'ann')
    ann2.trips.setShared(t.id, false)
    await nextTick()
    await syncOnce()
    expect(ann2.trips.byId(t.id)).toBeDefined()
    expect(ann2.trips.byId(t.id)!.shared).toBeFalsy()
    expect(shared[0].deleted).toBe(true)
    const bob2 = await useDevice('bob', 'bob')
    await syncOnce()
    expect(bob2.trips.byId(t.id)).toBeDefined()
    expect(bob2.trips.byId(t.id)!.shared).toBeFalsy()
    void bob
  })

  it('deleting a shared trip does not delete the partner copy', async () => {
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    ann.trips.setShared(t.id, true)
    await syncOnce()
    await useDevice('bob', 'bob')
    await syncOnce()
    const ann2 = await useDevice('ann', 'ann')
    ann2.trips.deleteTrip(t.id)
    await nextTick()
    await syncOnce()
    expect(ann2.trips.byId(t.id)).toBeUndefined()
    const bob2 = await useDevice('bob', 'bob')
    await syncOnce()
    expect(bob2.trips.byId(t.id)).toBeDefined()
    expect(bob2.trips.byId(t.id)!.shared).toBeFalsy()
  })

  it('when the link ends, shared trips stay as normal trips and are not lost', async () => {
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    ann.trips.setShared(t.id, true)
    await syncOnce()
    linked = false; shared = []
    await syncOnce()
    expect(ann.trips.byId(t.id)).toBeDefined()
    expect(ann.trips.byId(t.id)!.shared).toBeFalsy()
    expect(ann.settings.state.partner).toBeNull()
    await nextTick(); await syncOnce()
    expect((personal.ann.data as any).trips.map((x: any) => x.id)).toContain(t.id) // back in the personal copy
  })

  it('sharing the trip again after stopping revives the shared row', async () => {
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    ann.trips.setShared(t.id, true); await syncOnce()
    ann.trips.setShared(t.id, false); await nextTick(); await syncOnce()
    expect(shared[0].deleted).toBe(true)
    ann.trips.setShared(t.id, true); await nextTick(); await syncOnce()
    expect(shared[0].deleted).toBe(false)
    expect(ann.trips.byId(t.id)!.shared).toBe(true)
  })
})

describe('linking shares every trip of both partners', () => {
  const todoTitles = (t: { todos: { title: string }[] }) => t.todos.map((x) => x.title)

  it('existing trips and booklets of both partners reach each other without switching anything on', async () => {
    const ann = await useDevice('ann', 'ann')
    const rome = ann.trips.addTrip(trip)
    const old = ann.trips.addTrip({ destination: 'Lisbon', start: '2026-01-02', end: '2026-01-05', colorIndex: 1 })
    ann.trips.concludeTrip(old.id)
    await syncOnce()
    const bob = await useDevice('bob', 'bob')
    const oslo = bob.trips.addTrip({ ...trip, destination: 'Oslo' })
    await syncOnce()
    expect(bob.trips.trips.map((x) => x.destination).sort()).toEqual(['Lisbon', 'Oslo', 'Rome'])
    expect(bob.trips.byId(old.id)!.booklet).toBeDefined()
    expect(bob.trips.byId(oslo.id)!.shared).toBe(true)
    const ann2 = await useDevice('ann', 'ann')
    await syncOnce()
    expect(ann2.trips.byId(oslo.id)).toMatchObject({ destination: 'Oslo', shared: true })
    expect(ann2.trips.byId(rome.id)!.shared).toBe(true)
  })

  it('a trip made after linking is shared too', async () => {
    const ann = await useDevice('ann', 'ann')
    await syncOnce()
    const t = ann.trips.addTrip(trip)
    await nextTick(); await syncOnce()
    expect(shared.map((r) => r.trip_id)).toEqual([t.id])
  })

  it('nothing is shared without a partner', async () => {
    linked = false
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    await syncOnce()
    expect(shared).toHaveLength(0)
    expect(ann.trips.byId(t.id)!.shared).toBeFalsy()
  })

  it('a trip switched off stays off, also when it never reached the server', async () => {
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    ann.trips.setShared(t.id, true); ann.trips.setShared(t.id, false); await nextTick()
    await syncOnce(); await nextTick(); await syncOnce()
    expect(ann.trips.byId(t.id)!.shared).toBeFalsy()
    expect(shared.every((r) => r.deleted)).toBe(true)
    const bob = await useDevice('bob', 'bob')
    await syncOnce()
    expect(bob.trips.byId(t.id)).toBeUndefined()
  })

  it('a trip the server refuses stays a personal trip, and the others are still shared', async () => {
    const ann = await useDevice('ann', 'ann')
    const big = ann.trips.addTrip({ ...trip, destination: 'Huge' })
    const ok = ann.trips.addTrip(trip)
    tooLarge = 'Huge'
    await expect(syncOnce()).rejects.toThrow()
    expect(shared.map((r) => r.trip_id)).toEqual([ok.id])
    expect(ann.trips.byId(big.id)!.shared).toBeFalsy()
    await nextTick(); await syncOnce().catch(() => {})
    expect((personal.ann.data as any).trips.map((x: any) => x.id)).toEqual([big.id])
  })

  it('edits made offline on your other device survive the trip becoming shared', async () => {
    linked = false
    const phone = await useDevice('ann', 'ann')
    const t = phone.trips.addTrip(trip)
    phone.trips.addTodo(t.id, 'passport')
    await nextTick(); await syncOnce()
    await useDevice('laptop', 'ann'); await syncOnce()
    const offline = await useDevice('ann', 'ann')
    await new Promise((r) => setTimeout(r, 5))
    offline.trips.addActivity(t.id, { title: 'Forum', category: 'culture', date: '2027-05-02' })
    await nextTick()
    await new Promise((r) => setTimeout(r, 5))
    linked = true
    const laptop = await useDevice('laptop', 'ann'); await syncOnce(); await nextTick(); await syncOnce()
    expect(laptop.trips.byId(t.id)!.shared).toBe(true)
    const back = await useDevice('ann', 'ann'); await syncOnce(); await nextTick(); await syncOnce()
    expect(back.trips.byId(t.id)!.activities.map((a) => a.title)).toEqual(['Forum'])
    expect(todoTitles(back.trips.byId(t.id)!)).toEqual(['passport'])
    expect(shared[0].data.activities).toHaveLength(1)
    expect(shared[0].data.todos).toEqual([]) // private to-dos never go to the partner
  })

  it('a new device of yours gets the private to-dos of a shared trip and never replaces them with an empty list', async () => {
    const phone = await useDevice('ann', 'ann')
    const t = phone.trips.addTrip(trip)
    phone.trips.addTodo(t.id, 'passport')
    await nextTick(); await syncOnce(); await nextTick(); await syncOnce()
    const tablet = await useDevice('tablet', 'ann')
    await syncOnce(); await nextTick(); await syncOnce()
    expect(todoTitles(tablet.trips.byId(t.id)!)).toEqual(['passport'])
  })
})

describe('the downloadable cloud copy', () => {
  it('holds shared trips with your private to-dos, not only the personal copy', async () => {
    const ann = await useDevice('ann', 'ann')
    const t = ann.trips.addTrip(trip)
    ann.trips.addTodo(t.id, 'passport')
    await nextTick(); await syncOnce(); await nextTick(); await syncOnce()
    const copy = await fetchCloudCopy()
    expect(copy!.trips.map((x) => [x.destination, x.todos.map((d) => d.title)])).toEqual([['Rome', ['passport']]])
  })
})
