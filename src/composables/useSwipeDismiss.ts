import { computed, ref } from 'vue'
import { haptic } from '@/utils/haptics'

/**
 * Swipe-down-to-dismiss for sheets/drawers (Pointer Events: touch, pen, mouse).
 * Spread `handlers` onto the drag zone (the grab handle + header), give that zone `touch-action: none`, and apply `style`
 * to the panel. Past `threshold` px (or a quick flick) the panel animates out and `onDismiss` runs; otherwise it springs back.
 * `didDrag()` lets click handlers ignore the click that follows a drag.
 */
export function useSwipeDismiss(onDismiss: () => void, opts: { threshold?: number } = {}) {
  const threshold = opts.threshold ?? 90
  const dy = ref(0)
  const dragging = ref(false)
  const leaving = ref(false)
  let startY = 0, startT = 0, id = -1, moved = false

  function down(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    id = e.pointerId; startY = e.clientY; startT = performance.now(); moved = false
    dragging.value = true
    // Follow the pointer on window (not pointer capture): a plain tap still reaches the buttons inside the zone,
    // and a fast drag that leaves the zone keeps working.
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
    if (!dragging.value || e.pointerId !== id) return
    const raw = e.clientY - startY
    if (Math.abs(raw) > 4) moved = true
    // downward follows the finger; upward is resisted (rubber band)
    dy.value = raw > 0 ? raw : -Math.sqrt(-raw) * 2
  }
  function up(e: PointerEvent) {
    if (!dragging.value || e.pointerId !== id) return
    dragging.value = false
    unlisten()
    const v = dy.value / Math.max(1, performance.now() - startT) // px/ms, positive = downward
    if (dy.value > threshold || (v > 0.5 && dy.value > 24)) {
      leaving.value = true
      dy.value = Math.max(dy.value, 0) + 600
      haptic('tick')
      setTimeout(() => { onDismiss(); leaving.value = false; dy.value = 0 }, 180)
    } else dy.value = 0
  }
  function cancel() { dragging.value = false; unlisten(); dy.value = 0 }

  const style = computed(() => ({
    transform: dy.value ? `translateY(${dy.value}px)` : undefined,
    transition: dragging.value ? 'none' : 'transform 0.42s var(--ease-spring), opacity 0.25s',
    opacity: leaving.value ? 0 : undefined,
  }))

  return {
    dy, dragging, style,
    didDrag: () => moved,
    handlers: { onPointerdown: down },
  }
}
