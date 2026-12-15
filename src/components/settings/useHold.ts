import { onBeforeUnmount, ref } from 'vue'

/**
 * Press-and-hold logic shared by hold-to-confirm controls. `onConfirm` fires once the control has been held
 * for `duration` ms; releasing early (pointer up/leave/cancel, key up, blur) resets the progress.
 */
export function useHold(duration: () => number, onConfirm: () => void) {
  const progress = ref(0)
  const holding = ref(false)
  let raf = 0
  let start = 0

  function tick(now: number) {
    progress.value = Math.min(1, (now - start) / duration())
    if (progress.value >= 1) { stop(); onConfirm(); return }
    raf = requestAnimationFrame(tick)
  }
  function begin() {
    if (holding.value) return
    holding.value = true
    start = performance.now()
    raf = requestAnimationFrame(tick)
  }
  function stop() {
    cancelAnimationFrame(raf)
    holding.value = false
    progress.value = 0
  }
  onBeforeUnmount(() => cancelAnimationFrame(raf))
  return { progress, holding, begin, stop }
}
