import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast { id: number; message: string; undo?: () => void }

export const useToastStore = defineStore('toast', () => {
  const current = ref<Toast | null>(null)
  let seq = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let deadline = 0
  let remaining = 0
  let paused = false

  function arm(ms: number) {
    clearTimeout(timer)
    paused = false
    deadline = Date.now() + ms
    timer = setTimeout(() => dismiss(), ms)
  }
  /** A toast that was replaced can still be on screen for a moment: whatever it asks for must not hit the newer one. */
  const stale = (id?: number) => !current.value || (id !== undefined && id !== current.value.id)

  /** Show a message (Figma toast-message). With `undo`, shows the "Message with undo" variant. */
  function show(message: string, opts: { undo?: () => void; duration?: number } = {}) {
    current.value = { id: ++seq, message, undo: opts.undo }
    arm(opts.duration ?? (opts.undo ? 6000 : 3500))
  }
  function dismiss(id?: number) {
    if (stale(id)) return
    clearTimeout(timer)
    current.value = null
  }
  function runUndo(id?: number) {
    if (stale(id)) return
    const u = current.value?.undo
    dismiss()
    u?.()
  }

  /** Hold the toast open while the person is touching / hovering / focusing it, so it never vanishes mid-tap. */
  function pause(id?: number) {
    if (stale(id) || paused) return
    paused = true
    clearTimeout(timer)
    remaining = Math.max(1500, deadline - Date.now())
  }
  function resume(id?: number) { if (!stale(id) && paused) arm(remaining) }

  return { current, show, dismiss, runUndo, pause, resume }
})
