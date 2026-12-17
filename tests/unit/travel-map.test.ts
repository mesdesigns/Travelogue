import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/i18n'
import TravelMap from '@/components/settings/TravelMap.vue'
import { useTripsStore } from '@/stores/trips'
import { tripPlace } from '@/utils/places'

const push = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }), RouterLink: { template: '<a><slot /></a>' } }))

const booklet = (id: string, destination: string, colorIndex = 0, extra: object = {}) => ({
  id, destination, code: id.toUpperCase(), start: '2025-05-01', end: '2025-05-05', colorIndex, activities: [], ideas: [], todos: [], createdAt: 1, booklet: { createdAt: 2 }, ...extra,
})
function setup(trips: object[]) {
  localStorage.clear(); setActivePinia(createPinia())
  localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips, selectedId: null }))
  setActivePinia(createPinia())
  return mount(TravelMap, { props: { rounded: 'all' }, global: { plugins: [i18n], stubs: { Teleport: true } }, attachTo: document.body })
}
beforeEach(() => push.mockClear())

describe('travel map (beta)', () => {
  it('is marked as beta', () => {
    const w = setup([])
    expect(w.get('[data-testid=map-beta]').text()).toBe('Beta')
    expect(w.text()).toContain('Conclude a trip')
  })
  it('shows one dot per concluded trip, and none for trips that are still live', () => {
    const live = { ...booklet('live', 'Rome'), booklet: undefined }
    const w = setup([booklet('a', 'Tokyo'), booklet('b', 'Sydney'), live])
    expect(w.findAll('[data-testid=map-dot]')).toHaveLength(2)
  })
  it('opens that trip’s booklet when its dot is tapped', async () => {
    const w = setup([booklet('a', 'Tokyo'), booklet('b', 'Sydney')])
    const dot = w.findAll('[data-testid=map-dot]').find((d) => d.attributes('data-trip') === 'b')!
    expect(dot.attributes('aria-label')).toContain('Sydney')
    await dot.trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'booklet', params: { id: 'b' } })
  })
  it('puts every dot at the percentage of the picture that its place maps to', () => {
    const w = setup([booklet('a', 'Tokyo')])
    const style = w.get('[data-testid=map-dot]').attributes('style')!
    expect(style).toMatch(/left: 8\d\.\d+%/) // Japan is in the far east of the picture
    expect(style).toMatch(/top: 5\d\.\d+%/) // 36°N is a bit more than halfway down a map that starts at 84°N
  })
  it('says how many booklets it cannot place by name, and uses a place set by hand', async () => {
    const w = setup([booklet('a', 'Tokyo'), booklet('b', 'Atlantis')])
    expect(w.findAll('[data-testid=map-dot]')).toHaveLength(1)
    expect(w.text()).toContain('1 booklet isn’t on the map yet')
    const s = useTripsStore()
    s.setPlace('b', { lat: 10, lon: -30 })
    await flushPromises()
    expect(w.findAll('[data-testid=map-dot]')).toHaveLength(2)
    expect(w.text()).not.toContain('isn’t on the map yet')
    expect(tripPlace(s.byId('b')!)).toEqual({ lat: 10, lon: -30 })
    s.setPlace('b', undefined)
    expect(tripPlace(s.byId('b')!)).toBeNull()
  })
  it('merges dots that would overlap into one with a count', async () => {
    const w = setup([booklet('a', 'Paris'), booklet('b', 'London'), booklet('c', 'Brussels')])
    const cluster = w.get('[data-testid=map-cluster]')
    expect(cluster.text()).toBe('3')
    expect(w.findAll('[data-testid=map-dot]')).toHaveLength(0)
    await cluster.trigger('click')
    expect(push).not.toHaveBeenCalled() // a cluster lists its booklets instead of guessing one
  })
})

describe('keeping the place of a trip', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
  it('rejects nonsense and rounds what it keeps', () => {
    const s = useTripsStore()
    const t = s.addTrip({ destination: 'Somewhere', start: '2025-01-01', end: '2025-01-02', colorIndex: 0 })
    s.setPlace(t.id, { lat: 12.3456, lon: -45.6789 })
    expect(s.byId(t.id)!.place).toEqual({ lat: 12.35, lon: -45.68 })
    s.setPlace(t.id, { lat: 400, lon: 0 })
    expect(s.byId(t.id)!.place).toBeUndefined()
  })
})
