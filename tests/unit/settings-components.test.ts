import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/i18n'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import SettingsRadioGroup from '@/components/settings/SettingsRadioGroup.vue'
import HoldToConfirmButton from '@/components/ui/HoldToConfirmButton.vue'
import { formatRange } from '@/components/settings/formatRange'

const opts = { global: { plugins: [i18n] } }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('SettingsToggleRow', () => {
  it('is a switch that reflects and toggles its value', async () => {
    const w = mount(SettingsToggleRow, { props: { label: 'Reduce motion', description: 'd', modelValue: false, 'onUpdate:modelValue': (v: boolean) => w.setProps({ modelValue: v }) }, ...opts })
    const b = w.get('button')
    expect(b.attributes('role')).toBe('switch')
    expect(b.attributes('aria-checked')).toBe('false')
    await b.trigger('click')
    expect(w.get('button').attributes('aria-checked')).toBe('true')
  })
})

describe('SettingsRadioGroup', () => {
  it('renders a radiogroup of native radios and emits the choice', async () => {
    const w = mount(SettingsRadioGroup, { props: { label: 'Size', modelValue: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }, ...opts })
    expect(w.get('[role=radiogroup]').attributes('aria-label')).toBe('Size')
    expect(w.findAll('input[type=radio]')).toHaveLength(2)
    await w.findAll('input')[1].setValue(true)
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['b'])
  })
})

describe('HoldToConfirmButton', () => {
  it('does not confirm on a short press, confirms after the full hold', async () => {
    const w = mount(HoldToConfirmButton, { props: { label: 'Hold', duration: 80, tone: 'danger' }, ...opts })
    const b = w.get('button')
    await b.trigger('pointerdown', { pointerType: 'touch' })
    await sleep(20)
    await b.trigger('pointerup')
    await sleep(150)
    expect(w.emitted('confirm')).toBeUndefined()
    await b.trigger('pointerdown', { pointerType: 'touch' })
    await sleep(200)
    expect(w.emitted('confirm')).toHaveLength(1)
  })
  it('with a confirm dialog, a finished hold only asks; accepting confirms, cancelling does not', async () => {
    const w = mount(HoldToConfirmButton, { props: { label: 'Hold', duration: 60, tone: 'danger', confirmTitle: 'Delete?', confirmBody: 'Sure?', confirmLabel: 'Delete it' }, attachTo: document.body, ...opts })
    await w.get('button').trigger('pointerdown', { pointerType: 'touch' })
    await sleep(150)
    expect(w.emitted('confirm')).toBeUndefined()
    expect(document.body.querySelector('[role=alertdialog]')).not.toBeNull()
    ;(document.body.querySelector('[role=alertdialog] button') as HTMLButtonElement).click() // Cancel is first
    await sleep(50)
    expect(w.emitted('confirm')).toBeUndefined()
    await w.get('button').trigger('pointerdown', { pointerType: 'touch' })
    await sleep(150)
    ;(document.body.querySelector('[data-testid=confirm-dialog-ok]') as HTMLButtonElement).click()
    expect(w.emitted('confirm')).toHaveLength(1)
    w.unmount()
  })
  it('works from the keyboard (hold Space) and cancels on blur', async () => {
    const w = mount(HoldToConfirmButton, { props: { label: 'Hold', duration: 80 }, ...opts })
    const b = w.get('button')
    await b.trigger('keydown', { key: ' ' })
    await b.trigger('blur')
    await sleep(150)
    expect(w.emitted('confirm')).toBeUndefined()
    await b.trigger('keydown', { key: ' ' })
    await sleep(200)
    expect(w.emitted('confirm')).toHaveLength(1)
  })
})

describe('formatRange', () => {
  it('formats like the Figma archived-trip-card', () => {
    expect(formatRange('2026-10-08', '2026-10-12')).toBe('8–12 Oct 2026')
    expect(formatRange('2026-09-28', '2026-10-02')).toBe('28 Sep – 2 Oct 2026')
    expect(formatRange('2026-12-28', '2027-01-03')).toBe('28 Dec 2026 – 3 Jan 2027')
  })
})
