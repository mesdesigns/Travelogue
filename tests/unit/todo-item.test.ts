import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/i18n'
import TodoItem from '@/components/trip/TodoItem.vue'

function ptr(type: string, x: number, y = 0) {
  const e = new Event(type, { bubbles: true }) as Event & Record<string, unknown>
  Object.assign(e, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y })
  return e
}
describe('TodoItem swipe', () => {
  it('a long swipe left emits remove, a short one does not', async () => {
    vi.useFakeTimers()
    const w = mount(TodoItem, { props: { todo: { id: 'd', title: 'Pack', done: false } }, global: { plugins: [i18n] }, attachTo: document.body })
    const row = w.find('[data-testid="todo-row"] > div.relative')
    vi.spyOn(row.element, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect)
    row.element.dispatchEvent(ptr('pointerdown', 250))
    window.dispatchEvent(ptr('pointermove', 200)); window.dispatchEvent(ptr('pointermove', 100))
    await w.vm.$nextTick()
    expect((row.element as HTMLElement).style.transform).toBe('translateX(-150px)')
    window.dispatchEvent(ptr('pointerup', 100))
    vi.advanceTimersByTime(300)
    expect(w.emitted('remove')).toHaveLength(1)

    row.element.dispatchEvent(ptr('pointerdown', 250))
    window.dispatchEvent(ptr('pointermove', 230)); window.dispatchEvent(ptr('pointerup', 230))
    vi.advanceTimersByTime(300)
    expect(w.emitted('remove')).toHaveLength(1)
    vi.useRealTimers(); w.unmount()
  })
})

describe('TodoItem edit', () => {
  const mk = () => mount(TodoItem, { props: { todo: { id: 'd', title: 'Pack', done: false } }, global: { plugins: [i18n] }, attachTo: document.body })
  it('tap title, change it, Enter emits rename', async () => {
    const w = mk()
    await w.find('button[aria-label^="Edit"]').trigger('click')
    const input = w.find('input'); await input.setValue('  Pack socks ')
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('rename')).toEqual([['Pack socks']])
    expect(w.find('input').exists()).toBe(false)
    w.unmount()
  })
  it('Escape, empty or unchanged text does not rename', async () => {
    const w = mk()
    await w.find('button[aria-label^="Edit"]').trigger('click')
    await w.find('input').setValue('Nope'); await w.find('input').trigger('keydown', { key: 'Escape' })
    await w.find('button[aria-label^="Edit"]').trigger('click')
    await w.find('input').setValue('   '); await w.find('input').trigger('keydown', { key: 'Enter' })
    expect(w.emitted('rename')).toBeUndefined()
    w.unmount()
  })
})
