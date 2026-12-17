import { computed, ref } from 'vue'
import { haptic } from '@/utils/haptics'

/** Which way a drag is going once it has moved a few pixels: horizontal swipe, vertical scroll, or not decided yet. */
export function swipeAxis(dx: number, dy: number, slop = 8): 'x' | 'y' | 'undecided' {
  const ax = Math.abs(dx), ay = Math.abs(dy)
  if (ax < slop && ay < slop) return 'undecided'
  return ax > ay * 1.5 ? 'x' : 'y'
}
/** Row offset: follows the finger to the left (up to the row width), rubber-bands to the right. */
export function swipeOffset(dx: number, width: number): number {
  if (dx <= 0) return Math.max(dx, -width)
  return Math.sqrt(dx) * 2
}
/** Delete when pulled past ~40% of the row, or flicked left quickly (dt in ms) over a meaningful distance. */
export function shouldRemove(dx: number, dt: number, width: number): boolean {
  if (dx >= 0) return false
  if (-dx > width * 0.4) return true
  return -dx > 48 && -dx / Math.max(1, dt) > 0.6
}

/**
 * Swipe a list row to the left to remove it (the usual to-do list gesture). Works with touch, pen and mouse.
 * `handlers` go on the row; give it `touch-action: pan-y` so vertical scrolling stays with the browser.
 * `didDrag()` lets the row's click handler ignore the click that ends a drag. The caller supplies a keyboard route to the same action.
 */
export function useSwipeRemove(onRemove: () => void) {
  const dx = ref(0)
  const dragging = ref(false)
  const leaving = ref(false)
  let startX = 0, startY = 0, startT = 0, id = -1, axis: 'x' | 'y' | 'undecided' = 'undecided', width = 300, moved = false
  let el: HTMLElement | null = null

  function down(e: PointerEvent) {
    if (leaving.value || (e.pointerType === 'mouse' && e.button !== 0)) return
    el = e.currentTarget as HTMLElement
    width = el.getBoundingClientRect().width || 300
    id = e.pointerId; startX = e.clientX; startY = e.clientY; startT = performance.now(); axis = 'undecided'; moved = false
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }
  function unlisten() {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== id) return
    const rx = e.clientX - startX
    if (axis === 'undecided') {
      axis = swipeAxis(rx, e.clientY - startY)
      if (axis === 'y') { cancel(); return }
      if (axis === 'x') { dragging.value = true; moved = true }
    }
    if (axis === 'x') dx.value = swipeOffset(rx, width)
  }
  function up(e: PointerEvent) {
    if (e.pointerId !== id) return
    unlisten()
    if (axis !== 'x') { dragging.value = false; return }
    dragging.value = false
    if (shouldRemove(dx.value, performance.now() - startT, width)) {
      leaving.value = true
      dx.value = -width - 40
      haptic('tick')
      setTimeout(() => { onRemove(); leaving.value = false; dx.value = 0 }, 200)
    } else dx.value = 0
  }
  function cancel() { unlisten(); dragging.value = false; dx.value = 0 }

  /** Reveal progress 0..1 for the red delete layer behind the row. */
  const reveal = computed(() => Math.min(1, -dx.value / 72))
  const style = computed(() => ({
    transform: dx.value ? `translateX(${dx.value}px)` : undefined,
    transition: dragging.value ? 'none' : 'transform 0.35s var(--ease-spring)',
  }))
  return {
    dx, dragging, leaving, reveal, style,
    didDrag: () => { const m = moved; moved = false; return m },
    handlers: { onPointerdown: down },
  }
}
