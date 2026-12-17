import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/i18n'
import TripSheet from '@/components/trip/TripSheet.vue'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'

const push = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))

function setup(mode: 'add' | 'edit', tripId?: string) {
  return mount(TripSheet, {
    props: { open: true, mode, tripId },
    global: { plugins: [i18n], stubs: { teleport: true, transition: false } },
  })
}

describe('TripSheet', () => {
  beforeEach(() => { setActivePinia(createPinia()); push.mockClear(); localStorage.clear() })

  it('add: validates, adds, selects and navigates to Today', async () => {
    const w = setup('add')
    await w.find('form').trigger('submit')
    expect(w.text()).toContain('Enter a destination.')
    expect(useTripsStore().trips).toHaveLength(0)
    await w.find('input').setValue('Lisbon')
    await w.find('form').trigger('submit')
    const store = useTripsStore()
    expect(store.trips).toHaveLength(1)
    expect(store.trips[0].code).toBe('LIS')
    expect(store.selected?.id).toBe(store.trips[0].id)
    expect(push).toHaveBeenCalledWith({ name: 'today', params: { id: store.trips[0].id } })
    expect(w.emitted('close')).toBeTruthy()
  })

  it('edit: prefills, saves, conclude navigates and delete needs a hold', async () => {
    const store = useTripsStore()
    const tr = store.addTrip({ destination: 'Paris', start: '2030-01-03', end: '2030-01-11', colorIndex: 2 })
    const w = setup('edit', tr.id)
    expect((w.find('input').element as HTMLInputElement).value).toBe('Paris')
    expect(w.text()).toContain('9 days in total')
    await w.find('input').setValue('Rome')
    await w.find('[data-testid="trip-save"]').trigger('submit')
    await w.find('form').trigger('submit')
    expect(store.byId(tr.id)?.destination).toBe('Rome')

    // not over yet (2030): conclude is disabled and goes nowhere
    expect(w.find('[data-testid="trip-conclude"]').attributes('disabled')).toBeDefined()
    await w.find('[data-testid="trip-conclude"]').trigger('click')
    expect(push).not.toHaveBeenCalled()
    expect(w.text()).toContain('You can conclude this trip from 12 January')

    // once the dates are over it navigates
    store.updateTrip(tr.id, { start: '2020-01-03', end: '2020-01-11' })
    await w.vm.$nextTick()
    expect(w.find('[data-testid="trip-conclude"]').attributes('disabled')).toBeUndefined()
    await w.find('[data-testid="trip-conclude"]').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'booklet-create', params: { id: tr.id } })

    // a plain click on the delete button must not delete
    const del = w.find('[data-testid="trip-delete"] button')
    await del.trigger('click')
    expect(store.byId(tr.id)).toBeTruthy()
  })

  it('edit: delete after hold navigates home and shows a toast', async () => {
    vi.useFakeTimers()
    const store = useTripsStore()
    const tr = store.addTrip({ destination: 'Paris', start: '2030-01-03', end: '2030-01-11', colorIndex: 2 })
    const w = setup('edit', tr.id)
    w.findComponent({ name: 'HoldToConfirmButton' }).vm.$emit('confirm')
    vi.useRealTimers()
    expect(store.byId(tr.id)).toBeUndefined()
    expect(push).toHaveBeenCalledWith({ name: 'home' })
    expect(useToastStore().current?.message).toContain('Paris')
  })
})
