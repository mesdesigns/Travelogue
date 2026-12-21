import { haptic } from '@/utils/haptics'
import { prefersReducedMotion } from '@/utils/motion'
import { onBeforeUnmount, ref, shallowRef, type Ref } from 'vue'

export type DragKind = 'idea' | 'activity'
export interface DropTarget { date?: string; period?: string; ideas?: boolean }
/** x / y are where the drag STARTED (for the first paint of the ghost); the live pointer and the smoothed ghost position are kept out of Vue. */
export interface DragState { kind: DragKind; id: string; x: number; y: number; w: number; h: number; offX: number; offY: number }

interface Options {
  /** element that contains every draggable ([data-draggable]) */
  root: Ref<HTMLElement | null>
  onDrop: (kind: DragKind, id: string, target: DropTarget) => void
  /** the floating copy of the dragged item: moved with a transform every frame, eased behind the pointer, so it glides instead of stepping */
  ghost?: Ref<HTMLElement | null>
  /** horizontal strip that should auto-scroll while dragging */
  strip?: Ref<HTMLElement | null>
  holdMs?: number
}

export const targetKey = (t: DropTarget | null) => (t ? (t.ideas ? 'ideas' : `${t.date}|${t.period ?? ''}`) : '')

/**
 * Pointer-event drag & drop for touch, pen and mouse.
 * - Mouse: drag starts after a small movement.
 * - Touch/pen: press and hold (holdMs) to start, so normal scrolling keeps working; moving before the hold
 *   fires cancels it and the browser scrolls. Once dragging, touchmove is canceled to stop the page scrolling.
 * Drop targets are any element with [data-drop-date] (optionally [data-drop-period]) or [data-drop-ideas].
 */
export function useDragToDay(opts: Options) {
  const drag = ref<DragState | null>(null)
  const over = shallowRef<DropTarget | null>(null)
  let pending: { id: number; x: number; y: number; type: string; el: HTMLElement; timer?: ReturnType<typeof setTimeout> } | null = null
  let raf = 0
  const hold = opts.holdMs ?? 350
  let srcEl: HTMLElement | null = null
  const pointer = { x: 0, y: 0 } // the real pointer
  const eased = { x: 0, y: 0, t: 0 } // where the ghost is drawn

  function targetAt(x: number, y: number): DropTarget | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-date],[data-drop-ideas]')
    if (!el) return null
    if (el.hasAttribute('data-drop-ideas')) return { ideas: true }
    return { date: el.dataset.dropDate, period: el.dataset.dropPeriod }
  }

  function begin() {
    if (!pending) return
    const r = pending.el.getBoundingClientRect()
    srcEl = pending.el
    drag.value = {
      kind: pending.el.dataset.draggable as DragKind, id: pending.el.dataset.id ?? '',
      x: pending.x, y: pending.y, w: r.width, h: r.height, offX: pending.x - r.left, offY: pending.y - r.top,
    }
    pointer.x = eased.x = pending.x; pointer.y = eased.y = pending.y; eased.t = performance.now()
    haptic('select') // lift
    window.getSelection()?.removeAllRanges()
    over.value = targetAt(pending.x, pending.y)
    loop()
  }

  function loop() {
    cancelAnimationFrame(raf)
    const step = () => {
      const d = drag.value
      if (!d) return
      const { x, y } = pointer
      const edge = 90
      if (over.value?.ideas) { /* hovering the ideas drop spot: hold still */ }
      else if (y < edge + 40) window.scrollBy(0, -Math.ceil((edge + 40 - y) / 6))
      else if (y > window.innerHeight - edge - 60) window.scrollBy(0, Math.ceil((y - (window.innerHeight - edge - 60)) / 6))
      const strip = opts.strip?.value
      if (strip) {
        const r = strip.getBoundingClientRect()
        if (y > r.top - 30 && y < r.bottom + 30) {
          if (x < r.left + 40) strip.scrollLeft -= 8
          else if (x > r.right - 40) strip.scrollLeft += 8
        }
      }
      // The ghost eases toward the pointer (frame-rate independent) and leans a little into the direction it is moving.
      const now = performance.now(), dt = Math.min(48, now - eased.t); eased.t = now
      const calm = prefersReducedMotion()
      const k = calm ? 1 : 1 - Math.exp(-dt / 55)
      eased.x += (x - eased.x) * k; eased.y += (y - eased.y) * k
      const el = opts.ghost?.value
      if (el) {
        el.style.transform = `translate3d(${(eased.x - d.offX).toFixed(1)}px, ${(eased.y - d.offY).toFixed(1)}px, 0)`
        const lean = calm ? 0 : Math.max(-7, Math.min(7, (x - eased.x) * 0.18))
        el.style.rotate = `${(-1.5 + lean).toFixed(2)}deg`
      }
      const next = sameTarget(over.value, targetAt(x, y))
      if (next !== over.value) { over.value = next; if (next) haptic('tick') } // a light tick each time a new drop spot is entered
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
  }
  function sameTarget(a: DropTarget | null, b: DropTarget | null) { return targetKey(a) === targetKey(b) ? a : b }

  function clearPending() { if (pending?.timer) clearTimeout(pending.timer); pending = null }

  function onDown(e: PointerEvent) {
    if (drag.value || (e.pointerType === 'mouse' && e.button !== 0)) return
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-draggable]')
    if (!el || !opts.root.value?.contains(el)) return
    pending = { id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType, el }
    if (e.pointerType !== 'mouse') pending.timer = setTimeout(begin, hold)
  }
  function onMove(e: PointerEvent) {
    if (drag.value) { pointer.x = e.clientX; pointer.y = e.clientY; return } // no reactive write per move: the loop reads it each frame
    if (!pending || e.pointerId !== pending.id) return
    const dist = Math.hypot(e.clientX - pending.x, e.clientY - pending.y)
    if (pending.type === 'mouse') { if (dist > 5) { pending.x = e.clientX; pending.y = e.clientY; begin() } }
    else if (dist > 9) clearPending() // the user is scrolling, not dragging
  }
  function finish(e: PointerEvent, cancelled: boolean) {
    clearPending()
    const d = drag.value
    if (!d) return
    cancelAnimationFrame(raf)
    const t = cancelled ? null : targetAt(e.clientX, e.clientY)
    drag.value = null; over.value = null
    // the click that follows a drag must not open the item
    const source = pending?.el ?? srcEl
    const swallow = (ev: Event) => { if (source?.contains(ev.target as Node)) { ev.stopPropagation(); ev.preventDefault() } }
    window.addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 80)
    if (t) { haptic('success'); opts.onDrop(d.kind, d.id, t) }
  }
  const onUp = (e: PointerEvent) => finish(e, false)
  const onCancel = (e: PointerEvent) => finish(e, true)
  // Stops the page from scrolling under a finger once a drag is active.
  const onTouchMove = (e: TouchEvent) => { if (drag.value && e.cancelable) e.preventDefault() }
  const onContext = (e: Event) => { if (pending || drag.value) e.preventDefault() }
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && drag.value) finish(new PointerEvent('pointercancel'), true) }

  let attached: HTMLElement | null = null
  function attach() {
    const el = opts.root.value
    if (!el || attached === el) return
    detach()
    attached = el
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('contextmenu', onContext)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('keydown', onKey)
  }
  function detach() {
    if (!attached) return
    attached.removeEventListener('pointerdown', onDown)
    attached.removeEventListener('contextmenu', onContext)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    window.removeEventListener('touchmove', onTouchMove)
    window.removeEventListener('keydown', onKey)
    attached = null
  }
  onBeforeUnmount(() => { detach(); cancelAnimationFrame(raf); clearPending() })
  return { drag, over, attach, detach, targetKey }
}

