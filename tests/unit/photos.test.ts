import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { syncPhotos } from '@/services/photoSync'
import { signInOrUp } from '@/services/supabase'
import { usePhotosStore } from '@/stores/photos'
import { useTripsStore } from '@/stores/trips'
import { clearPhotos } from '@/utils/photoDb'
import { buildBackup, parseBackup, serializeBackup } from '@/utils/backup'

// A fake of the photo table with the visibility rule of supabase/schema.sql.
interface Row { owner: string; id: string; trip_id: string; activity_id: string; added_at: number; data: string | null; deleted: boolean }
let rows: Row[]
let shared: Set<string>
let me = 'anna'
let linked = true
let missing = false
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s })
const visible = (r: Row) => r.owner === me || (linked && shared.has(r.trip_id))
function fakeFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const url = new URL(String(input))
  if (url.pathname.startsWith('/auth/')) return Promise.resolve(json({ access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: me, email: `${me}@x.de` } }))
  if (missing) return Promise.resolve(json({}, 404))
  const id = url.searchParams.get('id')?.replace('eq.', '')
  if (init.method === 'POST') {
    const b = JSON.parse(String(init.body)) as Row
    if (rows.some((r) => r.owner === me && r.id === b.id)) return Promise.resolve(json({}, 409))
    rows.push({ ...b, owner: me, deleted: false })
    return Promise.resolve(new Response(null, { status: 201 }))
  }
  if (init.method === 'PATCH') { for (const r of rows) if (r.id === id && visible(r)) { r.deleted = true; r.data = null } return Promise.resolve(new Response(null, { status: 204 })) }
  if (url.searchParams.get('select') === 'id,data') {
    const want = url.searchParams.get('id')!.slice(4, -1).split(',').map((x) => x.replaceAll('"', ''))
    return Promise.resolve(json(rows.filter((r) => visible(r) && !r.deleted && want.includes(r.id))))
  }
  return Promise.resolve(json(rows.filter(visible).map(({ data: _d, owner: _o, ...head }) => head)))
}

const img = (n: string) => `data:image/jpeg;base64,${n}`
/** Another phone: its own empty database, signed in as `who`. */
async function device(who: string) {
  await clearPhotos(); localStorage.clear(); setActivePinia(createPinia()); me = who
  await signInOrUp(`${who}@x.de`, 'pw')
  const s = usePhotosStore(); await s.load(); return s
}
const srcs = (s: ReturnType<typeof usePhotosStore>) => s.forActivity('a1').map((p) => p.data).sort()

beforeEach(() => { rows = []; shared = new Set(['t1']); linked = true; missing = false; vi.stubGlobal('fetch', vi.fn(fakeFetch)) })

describe('activity photos across devices and partners', () => {
  it('both partners add pictures to one activity and neither loses any', async () => {
    const anna = await device('anna'); await anna.add('t1', 'a1', [img('AAAA'), img('BBBB')]); await syncPhotos()
    const ben = await device('ben'); await ben.add('t1', 'a1', [img('CCCC')]); await syncPhotos()
    expect(srcs(ben)).toEqual([img('AAAA'), img('BBBB'), img('CCCC')])
    const again = await device('anna'); await syncPhotos()
    expect(srcs(again)).toEqual([img('AAAA'), img('BBBB'), img('CCCC')])
  })

  it('a delete reaches the server and the other person, and does not come back', async () => {
    const anna = await device('anna'); await anna.add('t1', 'a1', [img('AAAA')]); await syncPhotos()
    const ben = await device('ben'); await syncPhotos()
    await ben.remove([ben.forActivity('a1')[0].id]); await syncPhotos(); await syncPhotos()
    expect(rows.every((r) => r.deleted && r.data === null)).toBe(true)
    await syncPhotos()
    expect(srcs(ben)).toEqual([])
  })

  it('forgetting on wipe deletes nothing on the server', async () => {
    const anna = await device('anna'); await anna.add('t1', 'a1', [img('AAAA')]); await syncPhotos()
    await anna.forget(anna.live().map((p) => p.id)); await syncPhotos()
    expect(rows.map((r) => r.deleted)).toEqual([false])
    expect(srcs(anna)).toEqual([])
  })

  it('the partner keeps a copy after the link ends, and it reaches their own other devices', async () => {
    const anna = await device('anna'); await anna.add('t1', 'a1', [img('AAAA')]); await syncPhotos()
    const ben = await device('ben'); await syncPhotos()
    linked = false; await syncPhotos()
    expect(srcs(ben)).toEqual([img('AAAA')])
    const ben2 = await device('ben'); await syncPhotos()
    expect(srcs(ben2)).toEqual([img('AAAA')])
  })

  it('keeps photos on the device and says so when the server has no photo table', async () => {
    const anna = await device('anna'); await anna.add('t1', 'a1', [img('AAAA')])
    missing = true; await syncPhotos()
    expect(anna.serverMissing).toBe(true)
    expect(srcs(anna)).toEqual([img('AAAA')])
  })
})

describe('photos in backups', () => {
  const photo = { id: 'p1', tripId: 't1', activityId: 'a1', addedAt: 1, data: img('AAAA') }
  it('round-trips, and drops damaged entries without failing', () => {
    const file = buildBackup([], {}, new Date(), [], [photo, { ...photo, id: 'p2', data: 'javascript:alert(1)' }])
    const res = parseBackup(serializeBackup(file))
    expect(res.ok && res.data.photos).toEqual([photo])
  })
  it('still reads a file written before photos existed, keeping its old single photo', () => {
    const old = { app: 'travelogue', format: 1, exportedAt: '', pool: [], prefs: {}, trips: [{ id: 't1', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-05', colorIndex: 1, createdAt: 1, ideas: [], todos: [], activities: [{ id: 'a1', title: 'Louvre', date: '2027-01-04', category: 'culture', done: false, photo: img('OLD0') }] }] }
    const res = parseBackup(JSON.stringify(old))
    expect(res.ok && res.data.trips[0].activities[0].photo).toBe(img('OLD0'))
    expect(res.ok && res.data.photos).toBeUndefined()
  })
  it('importing adds photos and never removes any', async () => {
    const anna = await device('anna'); await anna.add('t1', 'a1', [img('BBBB')])
    await anna.restore([photo])
    expect(srcs(anna)).toEqual([img('AAAA'), img('BBBB')])
  })
})

describe('concluding a trip', () => {
  it('keeps an unstamped activity that has pictures, like one with the old single photo', async () => {
    const photos = await device('anna')
    const trips = useTripsStore()
    const t = trips.addTrip({ destination: 'Paris', start: '2026-01-01', end: '2026-01-02', colorIndex: 1 })
    const withPictures = trips.addActivity(t.id, { title: 'Louvre', category: 'culture', date: '2026-01-01' })!
    trips.addActivity(t.id, { title: 'Skipped', category: 'food', date: '2026-01-01' })
    await photos.add(t.id, withPictures.id, [img('AAAA')])
    expect(trips.concludeTrip(t.id)).toBe(true)
    expect(trips.byId(t.id)!.activities.map((a) => a.title)).toEqual(['Louvre'])
    expect(trips.byId(t.id)!.booklet!.skipped).toBe(1)
  })
})
