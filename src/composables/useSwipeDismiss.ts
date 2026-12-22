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
  let recentY = 0, recentT = 0, prevY = 0, prevT = 0 // last two samples: a flick is judged by the end of the gesture, not its average

  function down(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    id = e.pointerId; startY = e.clientY; startT = performance.now(); moved = false
    recentY = prevY = e.clientY; recentT = prevT = e.timeStamp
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
    if (e.timeStamp - recentT > 30) { prevY = recentY; prevT = recentT }
    recentY = e.clientY; recentT = e.timeStamp
    const raw = e.clientY - startY
    if (Math.abs(raw) > 4) moved = true
    // downward follows the finger; upward is resisted (rubber band)
    dy.value = raw > 0 ? raw : -Math.sqrt(-raw) * 2
  }
  function up(e: PointerEvent) {
    if (!dragging.value || e.pointerId !== id) return
    dragging.value = false
    unlisten()
    const v = e.timeStamp - recentT > 80 ? 0 : (recentY - prevY) / Math.max(8, recentT - prevT) // px/ms right now, positive = downward
    if (dy.value > threshold || (v > 0.45 && dy.value > 16)) {
      leaving.value = true
      dy.value = Math.max(dy.value, 0) + 600
      haptic('tick')
      setTimeout(() => { onDismiss(); leaving.value = false; dy.value = 0 }, 160)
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
