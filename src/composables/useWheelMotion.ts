import { onBeforeUnmount, onMounted, ref } from 'vue'
import { haptic } from '@/utils/haptics'
import { prefersReducedMotion } from '@/utils/motion'
import { clampIndex, flingTarget, isSettled, nearestIndex, rubberBand, stepSpring, VelocityTracker, type SpringState } from '@/utils/wheelPhysics'

// The motion of a horizontal wheel for mouse and trackpad (desktop coverflow, day dial): ONE continuous float position,
// dragged 1:1, flung with the pointer's velocity and settled by the shared M3E spring. The position lives in plain variables and is
// handed to `render` in a rAF loop, so the DOM is written without a Vue re-render per frame. Same physics as the phone's TripWheel.
export interface WheelMotionOptions {
  count: () => number
  initial: () => number
  /** px of pointer travel per item while dragging */
  step: number
  /** px of mouse-wheel / trackpad scroll per item (default 60) */
  wheelStep?: number
  render: (pos: number) => void
  /** the item nearest the middle changed (while spinning or settling) */
  onNearest: (index: number) => void
}

export function useWheelMotion(o: WheelMotionOptions) {
  const el = ref<HTMLElement | null>(null)
  const wheelStep = o.wheelStep ?? 60
  let pos = 0, spring: SpringState = { x: 0, v: 0 }, target = 0, raf = 0, last = 0, lastNearest = 0, animating = false
  let down = false, moved = false, startX = 0, startPos = 0, pid = -1, suppressClick = false, lastMoveT = 0
  const tracker = new VelocityTracker(100)

  const nearest = () => nearestIndex(pos, o.count())
  /** Where the wheel is heading (or resting): the index keyboard and wheel steps are relative to. */
  const current = () => (animating ? target : nearest())

  function commitNearest(tick: boolean) {
    const idx = nearest()
    if (idx === lastNearest) return
    lastNearest = idx
    if (tick) haptic('tick')
    o.onNearest(idx)
  }
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    spring = stepSpring(spring, target, dt)
    pos = spring.x
    o.render(pos)
    commitNearest(true)
    if (isSettled(spring, target)) { pos = target; spring = { x: target, v: 0 }; animating = false; o.render(pos); commitNearest(false); return }
    raf = requestAnimationFrame(frame)
  }
  function goTo(index: number, velocity = 0) {
    const t = clampIndex(index, o.count())
    if (!velocity && !down && (animating ? t === target : Math.abs(pos - t) < 0.001)) return // already there (or already on its way)
    target = t
    cancelAnimationFrame(raf)
    if (prefersReducedMotion()) { pos = t; spring = { x: t, v: 0 }; animating = false; o.render(pos); commitNearest(false); return }
    spring = { x: pos, v: velocity }
    animating = true
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  /** Put the wheel on an index without animating (first paint, the list changed). */
  function jump(index: number) {
    cancelAnimationFrame(raf)
    animating = false
    pos = Math.min(Math.max(0, index), Math.max(0, o.count() - 1))
    spring = { x: pos, v: 0 }; target = pos; lastNearest = nearestIndex(pos, o.count())
    o.render(pos)
  }
  const stopMotion = () => { cancelAnimationFrame(raf); animating = false; spring = { x: pos, v: 0 } }

  // ---- drag (mouse, pen, touch laptop): dead zone so a click stays a click
  function onDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    down = true; moved = false; pid = e.pointerId; startX = e.clientX
    stopMotion()
    startPos = pos
    tracker.reset(); tracker.add(e.timeStamp, pos)
  }
  function onMove(e: PointerEvent) {
    if (!down || e.pointerId !== pid) return
    const dx = e.clientX - startX
    if (!moved && Math.abs(dx) < 6) return
    if (!moved) { moved = true; el.value?.setPointerCapture?.(pid) }
    const raw = startPos - dx / o.step // drag left = next
    pos = rubberBand(raw, 0, o.count() - 1)
    tracker.add(e.timeStamp, raw)
    lastMoveT = e.timeStamp
    o.render(pos)
    commitNearest(true)
  }
  function onUp(e: PointerEvent) {
    if (!down || e.pointerId !== pid) return
    down = false
    if (!moved) return
    suppressClick = true
    setTimeout(() => { suppressClick = false }, 0)
    // holding still before letting go means no fling, however fast the drag was a moment ago
    const v = e.timeStamp - lastMoveT > 80 ? 0 : tracker.velocity()
    goTo(flingTarget(pos, v, o.count()), Math.max(-30, Math.min(30, v)))
  }
  function onCancel(e: PointerEvent) {
    if (!down || e.pointerId !== pid) return
    down = false
    if (moved) goTo(nearest())
  }
  // the click that ends a drag is not a tap (capture phase, so no link or option under the pointer sees it)
  const onClickCapture = (e: Event) => { if (suppressClick) { e.preventDefault(); e.stopPropagation() } }

  // ---- mouse wheel / trackpad: one item per ~60px (sideways or up/down); the page scrolls normally once the ends are reached
  let acc = 0, accTimer: ReturnType<typeof setTimeout> | undefined
  function onWheel(e: WheelEvent) {
    const n = o.count()
    if (n < 2 || e.ctrlKey) return
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (!delta) return
    const dir = Math.sign(delta)
    const cur = current()
    if ((dir > 0 && cur >= n - 1) || (dir < 0 && cur <= 0)) return
    e.preventDefault()
    acc += delta
    clearTimeout(accTimer); accTimer = setTimeout(() => { acc = 0 }, 150)
    if (Math.abs(acc) >= wheelStep) { acc = 0; goTo(cur + dir) }
  }

  onMounted(() => {
    const n = el.value
    if (!n) return
    jump(o.initial())
    n.addEventListener('wheel', onWheel, { passive: false })
    n.addEventListener('click', onClickCapture, true)
    n.addEventListener('pointerdown', onDown)
    n.addEventListener('pointermove', onMove)
    n.addEventListener('pointerup', onUp)
    n.addEventListener('pointercancel', onCancel)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(raf); clearTimeout(accTimer)
    const n = el.value
    if (!n) return
    n.removeEventListener('wheel', onWheel)
    n.removeEventListener('click', onClickCapture, true)
    n.removeEventListener('pointerdown', onDown)
    n.removeEventListener('pointermove', onMove)
    n.removeEventListener('pointerup', onUp)
    n.removeEventListener('pointercancel', onCancel)
  })

  return { el, goTo, jump, current, nearest, isDragging: () => down && moved }
}
