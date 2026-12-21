import { onBeforeUnmount } from 'vue'

export const LONG_PRESS_MS = 500
const SLOP = 6 // px a finger may wander before the press counts as a drag

/**
 * Press and hold. `arm(e, fire)` on pointerdown, `move(e)` on pointermove (a drag cancels it), `cancel()` on up / cancel / leave.
 * `consumed()` is true for the click that ends a long press: that click must not also open the trip.
 */
export function useLongPress(ms = LONG_PRESS_MS) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let x = 0, y = 0, pid = -1
  let firedAt = 0
  const cancel = () => { clearTimeout(timer); timer = undefined }
  function arm(e: PointerEvent, fire: () => void) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    cancel()
    firedAt = 0 // a new press: the last long press can no longer swallow this one's click
    x = e.clientX; y = e.clientY; pid = e.pointerId
    timer = setTimeout(() => { timer = undefined; firedAt = Date.now(); fire() }, ms)
  }
  function move(e: PointerEvent) {
    if (timer && e.pointerId === pid && Math.hypot(e.clientX - x, e.clientY - y) > SLOP) cancel()
  }
  /** The click (or contextmenu) right after a long press: swallow it once. */
  function consumed(window = 800): boolean {
    if (!firedAt) return false
    const recent = Date.now() - firedAt < window
    firedAt = 0
    return recent
  }
  /** A long press just happened (without consuming it): the browser's own context menu for the same press is a duplicate. */
  const justFired = (window = 800) => !!firedAt && Date.now() - firedAt < window
  onBeforeUnmount(cancel)
  return { arm, move, cancel, consumed, justFired }
}
