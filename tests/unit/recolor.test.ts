import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { tripColor } from '@/utils/tripColor'

// Settings -> Your colors: changing a saved color moves the trips and waiting ideas that wear it.
describe('recolor', () => {
  beforeEach(() => { setActivePinia(createPinia()); localStorage.clear() })

  it('moves every trip and pool idea of the old color, and nothing else', () => {
    const s = useTripsStore()
    const a = s.addTrip({ destination: 'Lisbon', start: '2030-05-01', end: '2030-05-03', colorIndex: 0, color: '#2a4d8f' })
    const b = s.addTrip({ destination: 'Paris', start: '2030-06-01', end: '2030-06-03', colorIndex: 1, color: '#be123c' })
    s.pool.push({ id: 'i1', title: 'Fado', category: 'culture', colorIndex: a.colorIndex, color: '#2a4d8f', from: 'LIS' } as never)
    expect(s.recolor('#2a4d8f', '#2a9d8f').count).toBe(1)
    expect(tripColor(s.byId(a.id)!)).toBe('#2a9d8f')
    expect(tripColor(s.byId(b.id)!)).toBe('#be123c')
    expect(tripColor(s.pool[0])).toBe('#2a9d8f')
  })

  it('replaceColor keeps the position and merges duplicates', () => {
    const st = useSettingsStore()
    st.state.customColors = ['#111111', '#222222', '#333333']
    st.replaceColor('#222222', '#444444')
    expect(st.state.customColors).toEqual(['#111111', '#444444', '#333333'])
    st.replaceColor('#444444', '#111111')
    expect(st.state.customColors).toEqual(['#111111', '#333333'])
  })

  it('puts back only what the change touched, also when merging into a color in use', () => {
    const s = useTripsStore()
    const a = s.addTrip({ destination: 'Lisbon', start: '2030-05-01', end: '2030-05-03', colorIndex: 0, color: '#2a4d8f' })
    const b = s.addTrip({ destination: 'Paris', start: '2030-06-01', end: '2030-06-03', colorIndex: 1, color: '#be123c' })
    s.pool.push({ id: 'i1', title: 'Louvre', category: 'culture', colorIndex: 1, color: '#be123c', from: 'PAR' } as never)
    s.recolor('#2a4d8f', '#be123c').undo()
    expect(tripColor(s.byId(a.id)!)).toBe('#2a4d8f')
    expect(tripColor(s.byId(b.id)!)).toBe('#be123c')
    expect(s.pool.map((i) => i.id)).toEqual(['i1'])
    expect(s.byId(a.id)!.ideas).toEqual([])
  })
})
