import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'

vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { startAutoSync, syncOnce } from '@/services/sync'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'

// A fake server that behaves like Postgres where it matters for data use: jsonb hands object keys back in another order,
// every write moves updated_at, and a `select=` list limits what is downloaded.
type Row = Record<string, any>
let personal: Row | null, shared: Row[], linked: boolean, clock: number
let log: { method: string; table: string; withData: boolean }[]
const reorder = (v: any): any => Array.isArray(v) ? v.map(reorder) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().reverse().map((k) => [k, reorder(v[k])])) : v
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
const pick = (row: Row, select: string | null) => (select ? Object.fromEntries(select.split(',').map((k) => [k, row[k]])) : row)
const stamp = () => new Date(++clock * 1000).toISOString()

function fakeFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const url = new URL(String(input)), method = init.method ?? 'GET', body = init.body ? JSON.parse(String(init.body)) : {}
  const select = url.searchParams.get('select'), table = url.pathname.split('/').pop()!
  const answer = (rows: Row[]) => { const out = rows.map((r) => pick(r, select)); log.push({ method, table, withData: out.some((r) => 'data' in r) }); return Promise.resolve(json(out)) }
  if (table === 'get_partner') return Promise.resolve(json(linked ? { status: 'joined', name: 'Bo' } : { status: 'none' }))
  if (table === 'travelogue_data') {
    if (method === 'GET') return answer(personal ? [personal] : [])
    if (method === 'POST') { personal = { user_id: 'u', data: reorder(body.data), rev: 1, updated_at: stamp() }; log.push({ method, table, withData: false }); return Promise.resolve(json(null, 201)) }
    if (personal!.rev !== Number(url.searchParams.get('rev')!.slice(3))) return answer([])
    personal = { ...personal, data: reorder(body.data), rev: body.rev, updated_at: stamp() }; return answer([personal!])
  }
  if (table === 'shared_trips') {
    const ids = url.searchParams.get('trip_id')
    if (method === 'GET') return answer(ids ? shared.filter((r) => ids.includes(`"${r.trip_id}"`)) : shared)
    if (method === 'POST') { shared.push({ trip_id: body.trip_id, data: reorder(body.data), rev: 1, deleted: false, updated_at: stamp() }); log.push({ method, table, withData: false }); return Promise.resolve(json(null, 201)) }
    const row = shared.find((r) => ids === `eq.${r.trip_id}` && r.rev === Number(url.searchParams.get('rev')!.slice(3)))
    if (!row) return answer([])
    Object.assign(row, { ...(body.data ? { data: reorder(body.data) } : {}), deleted: body.deleted, rev: body.rev, updated_at: stamp() }); return answer([row])
  }
  return Promise.resolve(json(null, 204))
}

let user = 0
function device() {
  localStorage.setItem('travelogue-v2-session', JSON.stringify({ access_token: 't', refresh_token: 'r', expires_at: 9e9, user_id: `u${user}`, email: 'e@x.test' }))
  setActivePinia(createPinia())
  return { trips: useTripsStore(), settings: useSettingsStore() }
}
const trip = { destination: 'Rome', start: '2027-05-01', end: '2027-05-05', colorIndex: 2 }
const writes = () => log.filter((l) => l.method !== 'GET')
const downloads = () => log.filter((l) => l.withData)

beforeEach(() => { localStorage.clear(); personal = null; shared = []; linked = false; clock = 0; log = []; user++; vi.stubGlobal('fetch', vi.fn(fakeFetch)) })

describe('data used while nothing changes', () => {
  it('idle rounds neither upload nor download the trips again', async () => {
    const d = device()
    d.trips.addTrip(trip)
    await syncOnce(); await syncOnce()
    log = []
    await syncOnce(); await syncOnce(); await syncOnce()
    expect(writes()).toEqual([])
    expect(downloads()).toEqual([])
  })

  it('shared trips are not downloaded again either', async () => {
    linked = true
    const d = device()
    d.trips.addTrip(trip)
    await syncOnce(); await syncOnce()
    log = []
    await syncOnce(); await syncOnce()
    expect(writes()).toEqual([])
    expect(downloads()).toEqual([])
  })

  it('still picks up what another device or the partner changed', async () => {
    linked = true
    const d = device()
    const t = d.trips.addTrip(trip)
    await syncOnce(); await syncOnce()
    const theirs = JSON.parse(JSON.stringify(shared[0].data))
    Object.assign(shared[0], { data: { ...theirs, destination: 'Roma', updatedAt: Date.now() + 1000 }, rev: shared[0].rev + 1, updated_at: stamp() })
    await syncOnce()
    expect(d.trips.byId(t.id)!.destination).toBe('Roma')
  })

  it('a cloud copy that was deleted and written again is read again, although its revision restarts', async () => {
    const d = device()
    d.trips.addTrip(trip)
    await syncOnce(); await syncOnce()
    const copy = JSON.parse(JSON.stringify(personal!.data))
    copy.trips.push({ ...copy.trips[0], id: 'other', destination: 'Oslo' })
    personal = { user_id: `u${user}`, data: copy, rev: personal!.rev, updated_at: stamp() }
    await syncOnce()
    expect(d.trips.byId('other')!.destination).toBe('Oslo')
  })
})

describe('Wi-Fi only', () => {
  it('waits while on mobile data and syncs once back on Wi-Fi', async () => {
    vi.useFakeTimers()
    const net = Object.assign(new EventTarget(), { type: 'cellular' })
    Object.defineProperty(navigator, 'connection', { configurable: true, value: net })
    const d = device()
    d.settings.state.account = { name: 'e@x.test', server: 'https://x.test' }
    d.settings.state.sync.wifiOnly = true
    d.trips.addTrip(trip)
    await nextTick()
    startAutoSync()
    await vi.advanceTimersByTimeAsync(5000)
    expect(log).toEqual([])
    net.type = 'wifi'
    net.dispatchEvent(new Event('change'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(personal).not.toBeNull()
    vi.useRealTimers()
  })
})
