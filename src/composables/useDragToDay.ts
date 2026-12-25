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
  /** the floating copy under the pointer; its position and tilt are written straight to the DOM every frame */
  ghost?: Ref<HTMLElement | null>
  holdMs?: number
  /** widest the floating copy may be (default 320px) */
  ghostMax?: () => number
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
  const hold = opts.holdMs ?? 260
  let srcEl: HTMLElement | null = null
  // The live pointer lives in plain variables (no Vue re-render per move); the ghost is placed from them in the rAF loop.
  let px = 0, py = 0, lastX = 0, lastY = 0, tilt = 0, gx = 0, gy = 0, gw = 0
  let lastFrame = 0, prevX = 0
  // A drag that starts inside the bottom scroll zone (an idea lifted out of the tray) must leave it once before it scrolls down.
  let armedDown = true

  function targetAt(x: number, y: number): DropTarget | null {
    let el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-date],[data-drop-ideas]') ?? null
    if (!el) el = nearestZone(x, y)
    if (!el) return null
    if (el.hasAttribute('data-drop-ideas')) return { ideas: true }
    return { date: el.dataset.dropDate, period: el.dataset.dropPeriod }
  }

  /** A drop that lands in a gap between two zones still goes to the closest one (within reach of a thumb), never nowhere. */
  function nearestZone(x: number, y: number): HTMLElement | null {
    let best: HTMLElement | null = null, bestD = 28
    document.querySelectorAll<HTMLElement>('[data-drop-date],[data-drop-ideas]').forEach((z) => {
      const r = z.getBoundingClientRect()
      if (!r.width || !r.height) return
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
      if (d < bestD) { bestD = d; best = z }
    })
    return best
  }

  function begin() {
    if (!pending) return
    const r = pending.el.getBoundingClientRect()
    srcEl = pending.el
    // start from where the finger is NOW (it may have wandered a few px during the hold), keeping the grab point on the card
    const x = lastX || pending.x, y = lastY || pending.y
    gw = Math.min(r.width, opts.ghostMax?.() ?? 320)
    const k = gw / (r.width || 1) // the ghost is capped in width: keep the grab point proportional so it stays under the finger
    px = x; py = y; prevX = x; tilt = 0; lastFrame = 0
    gx = Math.min(Math.max((pending.x - r.left) * k, 0), gw)
    gy = pending.y - r.top
    armedDown = y <= window.innerHeight - 150
    drag.value = {
      kind: pending.el.dataset.draggable as DragKind, id: pending.el.dataset.id ?? '',
      x, y, w: r.width, h: r.height, offX: gx, offY: gy,
    }
    haptic('select') // lift
    window.getSelection()?.removeAllRanges()
    over.value = targetAt(x, y)
    loop()
  }

  function loop() {
    cancelAnimationFrame(raf)
    const step = () => {
      const d = drag.value
      if (!d) return
      const now = performance.now()
      const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 1 / 60
      lastFrame = now
      // ghost: exactly under the pointer (no smoothing = no lag), tilting a little into the direction of travel
      const vx = (px - prevX) / Math.max(dt, 0.001)
      prevX = px
      const wantTilt = Math.max(-5, Math.min(5, vx / 180)) - 1.5
      tilt += (wantTilt - tilt) * Math.min(1, dt * 14)
      const g = opts.ghost?.value
      if (g) {
        // `translate`, not `transform`: the individual rotate/scale properties are applied after `transform`, so a position put there gets rotated and scaled too and drifts away from the pointer
        g.style.translate = `${px - gx}px ${py - gy}px`
        g.style.rotate = `${tilt}deg`
      }
      const edge = 90
      const topZone = edge + 40, botZone = window.innerHeight - edge - 60
      // proportional, time-based auto-scroll: gentle at the edge of the zone, quick at the very edge
      // on a drop spot that sits near an edge (the ideas spot, a day on the dial): hold still, or it scrolls away from the finger
      if (over.value?.ideas || (over.value && !over.value.period)) { /* hold still */ }
      else if (py < topZone) window.scrollBy(0, -Math.min(22, (topZone - py) * 0.18 + 1) * dt * 60)
      else if (py <= botZone) armedDown = true
      else if (armedDown) window.scrollBy(0, Math.min(22, (py - botZone) * 0.18 + 1) * dt * 60)
      const strip = opts.strip?.value
      if (strip) {
        const r = strip.getBoundingClientRect()
        if (py > r.top - 30 && py < r.bottom + 30) {
          if (px < r.left + 40) strip.scrollLeft -= 8 * dt * 60
          else if (px > r.right - 40) strip.scrollLeft += 8 * dt * 60
        }
      }
      const next = sameTarget(over.value, targetAt(px, py))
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
    lastX = e.clientX; lastY = e.clientY
    if (e.pointerType !== 'mouse') pending.timer = setTimeout(begin, hold)
  }
  function onMove(e: PointerEvent) {
    lastX = e.clientX; lastY = e.clientY
    if (drag.value) { px = e.clientX; py = e.clientY; return }
    if (!pending || e.pointerId !== pending.id) return
    const dist = Math.hypot(e.clientX - pending.x, e.clientY - pending.y)
    if (pending.type === 'mouse') { if (dist > 4) begin() }
    else if (dist > 9) clearPending() // the user is scrolling, not dragging
  }
  function finish(e: PointerEvent, cancelled: boolean) {
    clearPending()
    const d = drag.value
    if (!d) return
    cancelAnimationFrame(raf)
    const t = cancelled ? null : targetAt(px, py)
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

