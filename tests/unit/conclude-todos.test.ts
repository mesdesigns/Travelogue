import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { canConclude } from '@/utils/dates'
import { useTripsStore } from '@/stores/trips'

describe('a trip can only be concluded after its dates', () => {
  it('is false before, during and on the last day; true from the day after', () => {
    const trip = { start: '2027-01-03', end: '2027-01-05' }
    expect(canConclude(trip, '2027-01-01')).toBe(false)
    expect(canConclude(trip, '2027-01-04')).toBe(false)
    expect(canConclude(trip, '2027-01-05')).toBe(false)
    expect(canConclude(trip, '2027-01-06')).toBe(true)
    expect(canConclude(trip, '2027-03-01')).toBe(true)
  })
})

describe('store: concluding and to-dos', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 5, 12)) })
  afterEach(() => vi.useRealTimers())

  it('refuses to conclude a trip that is not over, and leaves it untouched', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-05', colorIndex: 0 })
    expect(s.concludeTrip(t.id)).toBe(false)
    expect(t.booklet).toBeUndefined()
  })
  it('concludes once the last day has passed', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-05', colorIndex: 0 })
    vi.setSystemTime(new Date(2027, 0, 6, 0, 5))
    expect(s.concludeTrip(t.id, 'cover')).toBe(true)
    expect(t.booklet).toMatchObject({ cover: 'cover' })
  })

  it('puts a deleted to-do back where it was, with its state', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-05', colorIndex: 0 })
    const [a, b, c] = ['A', 'B', 'C'].map((x) => s.addTodo(t.id, x)!)
    s.toggleTodo(t.id, b.id)
    const index = t.todos.findIndex((x) => x.id === b.id)
    const snapshot = { ...b }
    s.removeTodo(t.id, b.id)
    expect(t.todos.map((x) => x.title)).toEqual(['A', 'C'])
    s.insertTodo(t.id, snapshot, index)
    expect(t.todos.map((x) => x.id)).toEqual([a.id, b.id, c.id])
    expect(t.todos[1].done).toBe(true)
  })

  it('renames a to-do in place, keeping its state, and ignores blank titles', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Paris', start: '2027-01-03', end: '2027-01-05', colorIndex: 0 })
    const a = s.addTodo(t.id, 'A')!
    s.toggleTodo(t.id, a.id)
    s.renameTodo(t.id, a.id, '  Passport ')
    expect(t.todos[0]).toMatchObject({ id: a.id, title: 'Passport', done: true })
    s.renameTodo(t.id, a.id, '   ')
    expect(t.todos[0].title).toBe('Passport')
  })
})
