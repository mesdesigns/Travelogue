import { haptic } from '@/utils/haptics'
import { onBeforeUnmount, ref, shallowRef, type Ref } from 'vue'

export type DragKind = 'idea' | 'activity'
export interface DropTarget { date?: string; period?: string; ideas?: boolean }
export interface DragState { kind: DragKind; id: string; x: number; y: number; w: number; h: number; offX: number; offY: number }

interface Options {
  /** element that contains every draggable ([data-draggable]) */
  root: Ref<HTMLElement | null>
  onDrop: (kind: DragKind, id: string, target: DropTarget) => void
  /** horizontal strip that should auto-scroll while dragging */
  strip?: Ref<HTMLElement | null>
  holdMs?: number
}

export const targetKey = (t: DropTarget | null) => (t ? (t.ideas ? 'ideas' : `${t.date}|${t.period ?? ''}`) : '')

/**
 * Pointer-event drag & drop for touch, pen and mouse.
 * - Mouse: drag starts after a small movement.
 * - Touch/pen: press and hold (holdMs) to start, so normal scrolling keeps working; moving before the hold
 *   fires cancels it and the browser scrolls. Once dragging, touchmove is cancelled to stop the page scrolling.
 * Drop targets are any element with [data-drop-date] (optionally [data-drop-period]) or [data-drop-ideas].
 */
export function useDragToDay(opts: Options) {
  const drag = ref<DragState | null>(null)
  const over = shallowRef<DropTarget | null>(null)
  let pending: { id: number; x: number; y: number; type: string; el: HTMLElement; timer?: ReturnType<typeof setTimeout> } | null = null
  let raf = 0
  const hold = opts.holdMs ?? 350
  let srcEl: HTMLElement | null = null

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
      const edge = 90
      if (over.value?.ideas) { /* hovering the ideas drop spot: hold still */ }
      else if (d.y < edge + 40) window.scrollBy(0, -Math.ceil((edge + 40 - d.y) / 6))
      else if (d.y > window.innerHeight - edge - 60) window.scrollBy(0, Math.ceil((d.y - (window.innerHeight - edge - 60)) / 6))
      const strip = opts.strip?.value
      if (strip) {
        const r = strip.getBoundingClientRect()
        if (d.y > r.top - 30 && d.y < r.bottom + 30) {
          if (d.x < r.left + 40) strip.scrollLeft -= 8
          else if (d.x > r.right - 40) strip.scrollLeft += 8
        }
      }
      const next = sameTarget(over.value, targetAt(d.x, d.y))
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
    if (drag.value) { drag.value = { ...drag.value, x: e.clientX, y: e.clientY }; return }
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

