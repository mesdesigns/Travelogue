import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast { id: number; message: string; undo?: () => void }

export const useToastStore = defineStore('toast', () => {
  const current = ref<Toast | null>(null)
  let seq = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  /** Show a message (Figma toast-message). With `undo`, shows the "Message with undo" variant. */
  function show(message: string, opts: { undo?: () => void; duration?: number } = {}) {
    clearTimeout(timer)
    current.value = { id: ++seq, message, undo: opts.undo }
    timer = setTimeout(dismiss, opts.duration ?? (opts.undo ? 6000 : 3500))
  }
  function dismiss() { clearTimeout(timer); current.value = null }
  function runUndo() { const u = current.value?.undo; dismiss(); u?.() }
  return { current, show, dismiss, runUndo }
})
