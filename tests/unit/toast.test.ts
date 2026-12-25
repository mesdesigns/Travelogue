import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useToastStore } from '@/stores/toast'

describe('toast timing', () => {
  beforeEach(() => { vi.useFakeTimers(); setActivePinia(createPinia()) })
  afterEach(() => { vi.useRealTimers() })

  it('keeps the remaining time when paused twice (hover, then focus)', () => {
    const toast = useToastStore()
    toast.show('Deleted', { undo: () => {} }) // 6000 ms
    vi.advanceTimersByTime(1000)
    toast.pause()
    vi.advanceTimersByTime(10_000)
    toast.pause()
    toast.resume()
    vi.advanceTimersByTime(4900)
    expect(toast.current).not.toBeNull()
    vi.advanceTimersByTime(200)
    expect(toast.current).toBeNull()
  })

  it('ignores actions aimed at a toast that was already replaced', () => {
    const toast = useToastStore()
    const first = vi.fn(), second = vi.fn()
    toast.show('one', { undo: first })
    const old = toast.current!.id
    toast.show('two', { undo: second })
    toast.runUndo(old)
    toast.dismiss(old)
    expect(first).not.toHaveBeenCalled()
    expect(second).not.toHaveBeenCalled()
    expect(toast.current?.message).toBe('two')
  })
})
