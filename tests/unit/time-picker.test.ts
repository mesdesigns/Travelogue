import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/i18n'
import TimePicker from '@/components/trip/TimePicker.vue'

const setup = (modelValue = '') => mount(TimePicker, { props: { modelValue, 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) }, global: { plugins: [i18n] } })
let w: ReturnType<typeof setup>
const chip = (name: string) => w.findAll('button').find((b) => b.text().startsWith(name))!
const btn = (label: string) => w.find(`button[aria-label="${label}"]`)
const spin = (label: string) => w.find(`[role="spinbutton"][aria-label="${label}"]`)

describe('TimePicker: part of the day first, exact time optional, no system pickers', () => {
  it('starts with "No time" selected when empty', () => {
    w = setup('')
    expect(chip('No time').attributes('aria-pressed')).toBe('true')
  })
  it('a part of the day sets a sensible time with one tap', async () => {
    w = setup('')
    await chip('Evening').trigger('click')
    expect(w.props('modelValue')).toBe('19:00')
    await chip('Morning').trigger('click')
    expect(w.props('modelValue')).toBe('09:00')
    await chip('Afternoon').trigger('click')
    expect(w.props('modelValue')).toBe('14:00')
  })
  it('keeps an exact time when its own part of the day is tapped again', async () => {
    w = setup('17:30')
    await chip('Evening').trigger('click')
    expect(w.props('modelValue')).toBe('17:30')
  })
  it('"No time" clears it', async () => {
    w = setup('14:30')
    await chip('No time').trigger('click')
    expect(w.props('modelValue')).toBe('')
  })

  it('never renders a native time, date, select or colour control', () => {
    w = setup('10:00')
    expect(w.find('input[type="time"], input[type="date"], input[type="color"], select').exists()).toBe(false)
  })
  it('steps the hour and the minutes (in fives) with big buttons, and wraps round', async () => {
    w = setup('09:30')
    await btn('Hour later').trigger('click')
    expect(w.props('modelValue')).toBe('10:30')
    await btn('Hour earlier').trigger('click'); await btn('Hour earlier').trigger('click')
    expect(w.props('modelValue')).toBe('08:30')
    await btn('Minutes later').trigger('click')
    expect(w.props('modelValue')).toBe('08:35')
    await btn('Minutes earlier').trigger('click'); await btn('Minutes earlier').trigger('click')
    expect(w.props('modelValue')).toBe('08:25')
  })
  it('wraps 23 to 0 and 55 to 0 without touching the other part', async () => {
    w = setup('23:55')
    await btn('Hour later').trigger('click')
    expect(w.props('modelValue')).toBe('00:55')
    await btn('Minutes later').trigger('click')
    expect(w.props('modelValue')).toBe('00:00')
  })
  it('the first press on an empty time starts from noon', async () => {
    w = setup('')
    await btn('Hour later').trigger('click')
    expect(w.props('modelValue')).toBe('13:00')
  })
  it('the stepped time selects the matching part of the day', async () => {
    w = setup('11:55')
    await btn('Hour later').trigger('click')
    expect(w.props('modelValue')).toBe('12:55')
    expect(chip('Afternoon').attributes('aria-pressed')).toBe('true')
  })
  it('works with the arrow keys as a spin button', async () => {
    w = setup('09:00')
    await spin('Hour').trigger('keydown', { key: 'ArrowUp' })
    expect(w.props('modelValue')).toBe('10:00')
    await spin('Minutes').trigger('keydown', { key: 'ArrowDown' })
    expect(w.props('modelValue')).toBe('10:55')
    expect(spin('Hour').attributes('aria-valuenow')).toBe('10')
    expect(spin('Hour').attributes('aria-valuetext')).toBe('10:55')
  })
})
