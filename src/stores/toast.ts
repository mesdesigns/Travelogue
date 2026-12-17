import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast { id: number; message: string; undo?: () => void }

export const useToastStore = defineStore('toast', () => {
  const current = ref<Toast | null>(null)
  let seq = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let deadline = 0
  let remaining = 0

  function arm(ms: number) {
    clearTimeout(timer)
    remaining = ms
    deadline = Date.now() + ms
    timer = setTimeout(dismiss, ms)
  }

  /** Show a message (Figma toast-message). With `undo`, shows the "Message with undo" variant. */
  function show(message: string, opts: { undo?: () => void; duration?: number } = {}) {
    current.value = { id: ++seq, message, undo: opts.undo }
    arm(opts.duration ?? (opts.undo ? 6000 : 3500))
  }
  function dismiss() { clearTimeout(timer); current.value = null }
  function runUndo() { const u = current.value?.undo; dismiss(); u?.() }

  /** Hold the toast open while the person is touching / hovering / focusing it, so it never vanishes mid-tap. */
  function pause() {
    if (!current.value) return
    clearTimeout(timer)
    remaining = Math.max(1500, deadline - Date.now())
  }
  function resume() { if (current.value) arm(remaining || 3000) }

  return { current, show, dismiss, runUndo, pause, resume }
})
