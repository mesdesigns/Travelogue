import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import type { Trip } from '@/types'
import { emptySnapshot, mergeSnapshots, parseSnapshot, sameSnapshot, type SyncSnapshot } from '@/utils/syncMerge'
import { useTripsStore } from '@/stores/trips'

const trip = (id: string, updatedAt: number, destination = id): Trip => ({
  id, destination, code: 'AAA', start: '2027-01-01', end: '2027-01-05', colorIndex: 0, activities: [], ideas: [], todos: [], createdAt: 1, updatedAt,
})
const snap = (p: Partial<SyncSnapshot>): SyncSnapshot => ({ ...emptySnapshot(), ...p })

describe('mergeSnapshots', () => {
  it('keeps trips that exist on only one device', () => {
    const m = mergeSnapshots(snap({ trips: [trip('a', 5)] }), snap({ trips: [trip('b', 5)] }))
    expect(m.trips.map((t) => t.id).sort()).toEqual(['a', 'b'])
  })
  it('keeps the most recently edited copy of the same trip', () => {
    const m = mergeSnapshots(snap({ trips: [trip('a', 5, 'old')] }), snap({ trips: [trip('a', 9, 'new')] }))
    expect(m.trips[0].destination).toBe('new')
    expect(mergeSnapshots(snap({ trips: [trip('a', 9, 'new')] }), snap({ trips: [trip('a', 5, 'old')] })).trips[0].destination).toBe('new')
  })
  it('a delete removes a trip that was not edited since, on either side', () => {
    const del = snap({ deleted: { a: 10 } })
    expect(mergeSnapshots(snap({ trips: [trip('a', 5)] }), del).trips).toEqual([])
    expect(mergeSnapshots(del, snap({ trips: [trip('a', 5)] })).trips).toEqual([])
  })
  it('an edit after the delete brings the trip back and clears the tombstone', () => {
    const m = mergeSnapshots(snap({ trips: [trip('a', 20)] }), snap({ deleted: { a: 10 } }))
    expect(m.trips).toHaveLength(1)
    expect(m.deleted.a).toBeUndefined()
  })
  it('the more recently changed pool wins', () => {
    const idea = { id: 'i', title: 'x', category: 'food' as const, colorIndex: 0, from: 'p' }
    const m = mergeSnapshots(snap({ pool: [], poolUpdatedAt: 3 }), snap({ pool: [idea], poolUpdatedAt: 7 }))
    expect(m.pool).toEqual([idea])
    expect(m.poolUpdatedAt).toBe(7)
  })
  it('is stable: merging the result again changes nothing', () => {
    const a = snap({ trips: [trip('a', 5), trip('c', 2)], deleted: { z: 4 } })
    const b = snap({ trips: [trip('a', 8), trip('b', 1)], poolUpdatedAt: 2 })
    const m = mergeSnapshots(a, b)
    expect(sameSnapshot(mergeSnapshots(m, b), m)).toBe(true)
    expect(sameSnapshot(mergeSnapshots(b, m), m)).toBe(true)
  })
})

describe('parseSnapshot', () => {
  it('survives garbage from the server', () => {
    expect(parseSnapshot(null)).toEqual(emptySnapshot())
    expect(parseSnapshot({ trips: [1, { id: 'a' }], deleted: { x: 'no', y: 3 } }).deleted).toEqual({ y: 3 })
  })
})

describe('trips store sync bookkeeping', () => {
  it('stamps edited trips, records deletes, and applying a snapshot is not an edit', async () => {
    localStorage.clear()
    setActivePinia(createPinia())
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Paris', start: '2027-01-01', end: '2027-01-03', colorIndex: 0 })
    await nextTick()
    const first = s.byId(t.id)!.updatedAt!
    expect(first).toBeGreaterThan(0)
    await new Promise((r) => setTimeout(r, 5))
    s.addActivity(t.id, { title: 'Louvre', date: '2027-01-01', category: 'culture' })
    expect(s.snapshot().trips[0].updatedAt!).toBeGreaterThan(first)

    const remote = snap({ trips: [trip('x', 7)] })
    s.applySnapshot(remote)
    await nextTick()
    expect(s.byId('x')!.updatedAt).toBe(7)

    s.deleteTrip('x')
    expect(s.snapshot().deleted.x).toBeGreaterThan(0)
  })
})

describe('to-dos sync with your devices, not the partner', () => {
  const fresh = () => { localStorage.clear(); setActivePinia(createPinia()); return useTripsStore() }
  const add = (s: ReturnType<typeof useTripsStore>) => s.addTrip({ destination: 'Paris', start: '2027-01-01', end: '2027-01-03', colorIndex: 0 })

  it('ticking a private to-do on a shared trip is not an edit of the trip (it must not win a merge with the partner)', async () => {
    const s = fresh(); const t = add(s)
    s.setShared(t.id, true)
    await nextTick()
    const before = s.byId(t.id)!.updatedAt!
    await new Promise((r) => setTimeout(r, 5))
    const td = s.addTodo(t.id, 'passport')!
    s.toggleTodo(t.id, td.id)
    await nextTick()
    expect(s.byId(t.id)!.updatedAt).toBe(before)
    expect(s.byId(t.id)!.todosUpdatedAt).toBeGreaterThan(before)
  })
  it('to-dos of a personal trip go to your other devices', () => {
    const s = fresh(); const t = add(s)
    s.addTodo(t.id, 'passport')
    expect(s.snapshot().trips[0].todos).toHaveLength(1)
  })
  it('on a shared trip the partner gets no to-dos unless they are shared, but your devices do', () => {
    const s = fresh(); const t = add(s)
    s.addTodo(t.id, 'passport'); s.setShared(t.id, true)
    expect(s.outbound(s.byId(t.id)!).todos).toEqual([])
    expect(s.snapshot().trips).toEqual([])
    expect(s.snapshot().privateTodos[t.id].todos.map((x) => x.title)).toEqual(['passport'])
    s.setTodosShared(t.id, true)
    expect(s.outbound(s.byId(t.id)!).todos).toHaveLength(1)
    expect(s.snapshot().privateTodos[t.id]).toBeUndefined()
  })
  it('private to-dos of a shared trip arrive from another device, newest wins', async () => {
    const s = fresh(); const t = add(s)
    s.setShared(t.id, true); await nextTick()
    s.applySnapshot(snap({ deleted: { [t.id]: 1 }, privateTodos: { [t.id]: { at: Date.now() + 1000, todos: [{ id: 'r1', title: 'tickets', done: false }] } } }))
    expect(s.byId(t.id)!.todos.map((x) => x.title)).toEqual(['tickets'])
    s.applySnapshot(snap({ privateTodos: { [t.id]: { at: 1, todos: [] } } }))
    expect(s.byId(t.id)!.todos.map((x) => x.title)).toEqual(['tickets'])
    expect(mergeSnapshots(snap({ privateTodos: { a: { at: 5, todos: [] } } }), snap({ privateTodos: { a: { at: 9, todos: [{ id: 'x', title: 'x', done: false }] } } })).privateTodos.a.at).toBe(9)
  })
  it('a cloud copy from an older version (to-dos stripped) never wipes local to-dos, a current one replaces them', () => {
    const s = fresh(); const t = add(s)
    s.addTodo(t.id, 'passport')
    s.applySnapshot(snap({ trips: [{ ...trip(t.id, Date.now() + 1000, 'Paris'), todos: [] }] }))
    expect(s.byId(t.id)!.todos).toHaveLength(1)
    s.applySnapshot(snap({ trips: [{ ...trip(t.id, Date.now() + 2000, 'Paris'), todos: [], todosSynced: true }] }))
    expect(s.byId(t.id)!.todos).toEqual([])
  })
  it('a merged copy from elsewhere never wipes the local to-dos', () => {
    const s = fresh(); const t = add(s)
    s.addTodo(t.id, 'passport')
    s.applySnapshot(snap({ trips: [{ ...trip(t.id, Date.now() + 1000, 'Paris'), todos: [] }] }))
    expect(s.byId(t.id)!.todos.map((x) => x.title)).toEqual(['passport'])
  })
  it('shared to-dos come in from elsewhere and join the local ones', () => {
    const s = fresh(); const t = add(s)
    s.addTodo(t.id, 'passport')
    s.applySnapshot(snap({ trips: [{ ...trip(t.id, Date.now() + 1000, 'Paris'), todosShared: true, todos: [{ id: 'r1', title: 'tickets', done: false }] }] }))
    expect(s.byId(t.id)!.todos.map((x) => x.title).sort()).toEqual(['passport', 'tickets'])
  })
})

describe('private to-dos of a shared trip on a second device', () => {
  it('arrive even when the partner edited the trip after the to-dos were written', () => {
    localStorage.clear(); setActivePinia(createPinia()); const s = useTripsStore() // device B: has never seen this trip
    // the partner's copy carries no to-dos and a newer edit time than the to-dos
    s.adoptSharedTrip({ ...trip('shared1', 5000), shared: true })
    s.applySnapshot(snap({ privateTodos: { shared1: { at: 1000, todos: [{ id: 'r1', title: 'tickets', done: false }] } } }))
    expect(s.byId('shared1')!.todos.map((x) => x.title)).toEqual(['tickets'])
  })
})
