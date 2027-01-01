<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Trip } from '@/types'
import TripPill from './TripPill.vue'
import { formatRange } from '@/utils/dates'
import { useTripsStore } from '@/stores/trips'
import { haptic } from '@/utils/haptics'
import { prefersReducedMotion } from '@/utils/motion'
import { useLongPress } from '@/composables/useLongPress'
import {
  cardVisual, clampIndex, flingTarget, isSettled, nearestIndex, rubberBand, stepSpring, VelocityTracker, type SpringState,
} from '@/utils/wheelPhysics'

// Figma: trip-wheel-carousel. The wheel has ONE continuous position (`pos`, a float card index). Every card is a pure function of
// (index - pos), so cards follow the finger 1:1 while dragging, then a velocity-based fling and an M3E spring settle on a card.
// Position lives in a plain variable and is written straight to the DOM in a rAF loop (transform/opacity only): no Vue re-render per frame.
const props = defineProps<{ trips: Trip[]; selectedId: string | null; compact?: boolean }>() // compact: little room above the middle card
const emit = defineEmits<{ select: [id: string]; open: [id: string]; peek: [id: string] }>()
const { t } = useI18n()
const store = useTripsStore()
const uid = useId()

const CARD_H = 82 // px, pill height at full size
const PAD = 16
const STEP = 100 // px of finger travel per card
const OFFSET_RING = [0, 104, 203] as const

const selIdx = computed(() => Math.max(0, props.trips.findIndex((x) => x.id === props.selectedId)))
const ext = computed(() => OFFSET_RING[Math.min(2, props.trips.length - 1)] ?? 0)
// symmetric, depends only on how many trips there are, so selecting never shifts the layout below
// compact (a ticket is pinned above): turned-past cards fade out at the top edge instead of getting a full ring of room
const above = computed(() => (props.compact ? Math.min(ext.value, 40) : ext.value))
const height = computed(() => above.value + ext.value + CARD_H + 2 * PAD)

const box = ref<HTMLElement | null>(null)
const cards = new Map<string, HTMLElement>()
const setCard = (id: string) => (el: unknown) => { if (el) cards.set(id, el as HTMLElement); else cards.delete(id) }

let pos = 0 // current (float) position
let spring: SpringState = { x: 0, v: 0 }
let target = 0
let raf = 0
let last = 0
let lastNearest = 0
let animating = false
let lastEmitted: string | null = null // our own select events must not be mistaken for outside changes

const reducedMotion = prefersReducedMotion

function render() {
  props.trips.forEach((tr, i) => {
    const el = cards.get(tr.id)
    if (!el) return
    const v = cardVisual(i - pos)
    el.style.transform = `translateY(calc(-50% + ${v.y.toFixed(2)}px)) rotate(${v.rotate.toFixed(2)}deg) scale(${v.scale.toFixed(4)})`
    el.style.opacity = String(Math.round(v.opacity * 1000) / 1000)
    el.style.zIndex = String(v.z)
    el.style.pointerEvents = v.interactive ? 'auto' : 'none'
    el.style.filter = v.shadow > 0.02 ? `drop-shadow(0 8px 12px rgba(0,0,0,${(0.14 * v.shadow).toFixed(3)}))` : 'none'
  })
}

/** Tell the store which trip is now in the middle (only when it changes), with a haptic tick. */
function commitNearest(tick: boolean) {
  const idx = nearestIndex(pos, props.trips.length)
  if (idx === lastNearest) return
  lastNearest = idx
  if (tick) haptic('tick')
  const tr = props.trips[idx]
  if (tr && tr.id !== props.selectedId) { lastEmitted = tr.id; emit('select', tr.id) }
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  spring = stepSpring(spring, target, dt)
  pos = spring.x
  render()
  commitNearest(true)
  if (isSettled(spring, target)) { pos = target; spring = { x: target, v: 0 }; animating = false; render(); commitNearest(false); return }
  raf = requestAnimationFrame(frame)
}

/** Spring to a card index (optionally carrying release velocity). Reduced motion: jump. */
function animateTo(index: number, velocity = 0) {
  target = clampIndex(index, props.trips.length)
  cancelAnimationFrame(raf)
  if (reducedMotion()) { pos = target; spring = { x: target, v: 0 }; animating = false; render(); commitNearest(false); return }
  spring = { x: pos, v: velocity }
  animating = true
  last = performance.now()
  raf = requestAnimationFrame(frame)
}
const stop = () => { cancelAnimationFrame(raf); animating = false; spring = { x: pos, v: 0 } }

// ---- drag ----
const tracker = new VelocityTracker(100)
let down = false, moved = false, startY = 0, startPos = 0, pid = -1, rawPos = 0
let suppressClick = false
const press = useLongPress()
/** Press and hold on a ticket: quick info for that trip (the middle one when the press is not on a ticket, e.g. the context-menu key). */
function peek(id: string | undefined) {
  const tr = props.trips.find((x) => x.id === id) ?? props.trips[nearestIndex(pos, props.trips.length)]
  if (!tr) return
  haptic('select')
  emit('peek', tr.id)
}
function onContext(e: MouseEvent) {
  e.preventDefault()
  if (press.justFired()) return // the long press already opened it
  const card = (e.target as HTMLElement).closest<HTMLElement>('[data-trip-id]')
  peek(card?.dataset.tripId)
}

function onDown(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  down = true; moved = false; pid = e.pointerId; startY = e.clientY
  stop() // grabbing a moving wheel stops it right under the finger
  const card = (e.target as HTMLElement).closest<HTMLElement>('[data-trip-id]')
  if (card) press.arm(e, () => { if (moved) return; down = false; peek(card.dataset.tripId) })
  startPos = pos; rawPos = pos
  tracker.reset(); tracker.add(e.timeStamp, pos)
}
function onMove(e: PointerEvent) {
  if (!down || e.pointerId !== pid) return
  const dy = e.clientY - startY
  press.move(e)
  if (!moved && Math.abs(dy) < 6) return // dead zone: a tap must stay a tap
  if (!moved) { moved = true; box.value?.setPointerCapture?.(pid) }
  rawPos = startPos - dy / STEP // finger up = next card
  pos = rubberBand(rawPos, 0, props.trips.length - 1)
  tracker.add(e.timeStamp, rawPos)
  render()
  commitNearest(true)
}
function onUp(e: PointerEvent) {
  if (!down || e.pointerId !== pid) return
  down = false
  press.cancel()
  if (!moved) return
  suppressClick = true
  setTimeout(() => { suppressClick = false }, 0)
  const v = tracker.velocity()
  const idx = flingTarget(pos, v, props.trips.length)
  animateTo(idx, Math.max(-30, Math.min(30, v)))
}
function onCancel(e: PointerEvent) {
  if (!down || e.pointerId !== pid) return
  down = false
  press.cancel()
  if (moved) animateTo(nearestIndex(pos, props.trips.length))
}

// ---- mouse wheel / trackpad: one card per ~60px of scroll; the page scrolls normally at the ends ----
let wheelAcc = 0, wheelTimer: ReturnType<typeof setTimeout> | undefined
function onWheel(e: WheelEvent) {
  const n = props.trips.length
  if (n < 2) return
  const cur = animating ? target : nearestIndex(pos, n)
  const dir = Math.sign(e.deltaY)
  if ((dir > 0 && cur >= n - 1) || (dir < 0 && cur <= 0)) return // let the page scroll
  e.preventDefault()
  wheelAcc += e.deltaY
  clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { wheelAcc = 0 }, 150)
  if (Math.abs(wheelAcc) >= 60) { wheelAcc = 0; animateTo(cur + dir) }
}

// ---- keyboard / click / outside changes ----
function selectAt(i: number) { animateTo(i) }
function onKey(e: KeyboardEvent) {
  const k = e.key
  const cur = animating ? target : nearestIndex(pos, props.trips.length)
  if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); selectAt(cur - 1) }
  else if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); selectAt(cur + 1) }
  else if (k === 'Home') { e.preventDefault(); selectAt(0) }
  else if (k === 'End') { e.preventDefault(); selectAt(props.trips.length - 1) }
  else if (k === 'Enter' || k === ' ') { e.preventDefault(); const tr = props.trips[nearestIndex(pos, props.trips.length)]; if (tr) emit('open', tr.id) }
}
function onClickCard(tr: Trip, i: number) {
  if (suppressClick || press.consumed()) return // the click that ends a drag or a long press is not a tap
  box.value?.focus({ preventScroll: true })
  if (i === nearestIndex(pos, props.trips.length) && !animating) emit('open', tr.id)
  else animateTo(i)
}

// selection changed from outside (e.g. a trip was added): glide there
watch(() => props.selectedId, () => {
  if (down || props.selectedId === lastEmitted) return
  const i = selIdx.value
  if (i !== nearestIndex(animating ? target : pos, props.trips.length)) animateTo(i)
})
// trips added/removed/edited: keep position valid and redraw
watch(() => props.trips.map((x) => x.id).join('|'), async () => {
  await nextTick()
  const n = props.trips.length
  pos = Math.min(Math.max(0, pos), Math.max(0, n - 1))
  if (!animating) { const i = selIdx.value; pos = i; spring = { x: i, v: 0 }; target = i; lastNearest = i }
  render()
})
onMounted(() => {
  pos = selIdx.value; spring = { x: pos, v: 0 }; target = pos; lastNearest = pos
  render()
  box.value?.addEventListener('wheel', onWheel, { passive: false })
})
onBeforeUnmount(() => { cancelAnimationFrame(raf); clearTimeout(wheelTimer); box.value?.removeEventListener('wheel', onWheel) })

const optionId = (id: string) => `${uid}-${id}`
const label = (tr: Trip) => {
  if (tr.undated) return `${tr.destination}, ${t('home.noDates')}`
  const n = store.daysToGo(tr)
  const status = store.isOngoing(tr)
    ? (store.dayCount(tr) > 1 ? t('home.dayOf', { day: 1 - n, total: store.dayCount(tr) }) : t('home.today'))
    : n > 0 ? t('home.daysToGo', n) : t('home.ended')
  return `${tr.destination}, ${status}, ${formatRange(tr.start, tr.end)}`
}
</script>

<template>
  <div
    ref="box"
    role="listbox"
    tabindex="0"
    aria-orientation="vertical"
    :aria-label="t('home.tripList')"
    :aria-activedescendant="trips[selIdx] ? optionId(trips[selIdx].id) : undefined"
    class="relative isolate w-full touch-none select-none rounded-3xl [-webkit-touch-callout:none]"
    :style="{ height: `${height}px`, ...(compact ? { clipPath: 'inset(0 -24px)', maskImage: 'linear-gradient(transparent, black 40px)', maskClip: 'no-clip' } : {}) }"
    @keydown="onKey" @contextmenu="onContext"
    @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onCancel"
  >
    <div
      v-for="(tr, i) in trips"
      :id="optionId(tr.id)"
      :key="tr.id"
      role="option"
      :aria-selected="i === selIdx"
      :aria-label="label(tr)"
      :aria-describedby="i === selIdx ? `${uid}-hint` : undefined"
      :ref="setCard(tr.id)"
      :data-trip-id="tr.id"
      class="absolute inset-x-0 cursor-pointer will-change-transform"
      :style="{ top: `${above + PAD + CARD_H / 2}px` }"
      @click="onClickCard(tr, i)"
    >
      <TripPill :trip="tr" />
    </div>
    <span :id="`${uid}-hint`" class="sr-only">{{ t('home.tripOpenHint') }}</span>
  </div>
</template>
