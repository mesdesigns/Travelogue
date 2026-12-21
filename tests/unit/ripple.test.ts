import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { installRipple } from '@/utils/ripple'

// A mouse or pen press starts the ripple straight away; it used to throw (a const was read before it was set) and never animate.
describe('ripple', () => {
  const animate = vi.fn(() => ({ cancel: vi.fn() }))
  beforeAll(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    installRipple()
  })
  afterEach(() => { animate.mockClear(); document.body.innerHTML = '' })

  const press = (pointerType: string) => {
    const el = document.createElement('button'); el.className = 'press'; document.body.append(el)
    Object.assign(el, { animate, getAnimations: () => [] })
    const errors: unknown[] = []
    const onError = (e: ErrorEvent) => { errors.push(e.error ?? e.message); e.preventDefault() }
    window.addEventListener('error', onError)
    const ev = new Event('pointerdown', { bubbles: true }) as Event & Record<string, unknown>
    Object.assign(ev, { pointerType, button: 0, clientX: 3, clientY: 4 })
    el.dispatchEvent(ev)
    window.removeEventListener('error', onError)
    return errors
  }

  it('a mouse press starts the ripple without throwing', () => {
    const errors = press('mouse')
    expect(errors).toEqual([])
    expect(animate).toHaveBeenCalledTimes(1)
  })
  it('a pen press does the same', () => {
    expect(press('pen')).toEqual([])
    expect(animate).toHaveBeenCalledTimes(1)
  })
})
