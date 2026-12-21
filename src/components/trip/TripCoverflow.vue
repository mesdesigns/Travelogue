<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretLeft, PhCaretRight } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import TripCover from './TripCover.vue'
import { useTripsStore } from '@/stores/trips'
import { useWheelMotion } from '@/composables/useWheelMotion'
import { coverVisual } from '@/utils/wheelPhysics'
import { useLongPress } from '@/composables/useLongPress'
import { haptic } from '@/utils/haptics'

// Desktop Home: the trips as a coverflow in the middle of the screen. The wheel's physics (one float position, drag, fling, spring),
// turned sideways: scroll, drag, arrow keys or the two buttons spin it, a click on a side cover brings it to the middle and the
// middle cover is a real link into the trip. Every cover is a link, so Tab reaches them all and brings the focused one forward.
const props = defineProps<{ trips: Trip[]; selectedId: string | null }>()
const emit = defineEmits<{ select: [id: string]; peek: [id: string] }>()
const { t } = useI18n()
const store = useTripsStore()

const selIdx = computed(() => Math.max(0, props.trips.findIndex((x) => x.id === props.selectedId)))
const index = ref(selIdx.value) // the trip in the middle (reactive copy, for the buttons and the live region)
const covers = new Map<string, HTMLElement>()
const links = new Map<string, HTMLElement>()
const setCover = (id: string) => (el: unknown) => { if (el) covers.set(id, el as HTMLElement); else covers.delete(id) }
const setLink = (id: string) => (el: unknown) => { if (el) links.set(id, el as HTMLElement); else links.delete(id) }
let lastEmitted: string | null = null // our own select events must not be mistaken for outside changes

function render(pos: number) {
  props.trips.forEach((tr, i) => {
    const el = covers.get(tr.id)
    if (!el) return
    const v = coverVisual(i - pos)
    el.style.transform = `translate3d(${v.x.toFixed(2)}px, 0, ${v.z.toFixed(2)}px) rotateY(${v.rotateY.toFixed(2)}deg)`
    el.style.opacity = String(Math.round(v.opacity * 1000) / 1000)
    el.style.zIndex = String(v.zIndex)
    el.style.visibility = v.visible ? 'visible' : 'hidden'
    el.style.pointerEvents = v.interactive ? 'auto' : 'none'
    el.style.filter = `brightness(${(1 - 0.14 * Math.min(1, Math.abs(i - pos))).toFixed(3)})`
  })
}
const motion = useWheelMotion({
  count: () => props.trips.length,
  initial: () => selIdx.value,
  step: 150,
  render,
  onNearest(i) {
    index.value = i
    const tr = props.trips[i]
    if (tr && tr.id !== props.selectedId) { lastEmitted = tr.id; emit('select', tr.id) }
  },
})
const stage = motion.el

function status(tr: Trip): string {
  if (tr.undated) return t('home.noDates')
  const n = store.daysToGo(tr)
  if (store.isOngoing(tr)) return store.dayCount(tr) > 1 ? t('home.dayOf', { day: 1 - n, total: store.dayCount(tr) }) : t('home.today')
  return n > 0 ? t('home.daysToGo', n) : t('home.ended')
}
const label = (tr: Trip) => `${tr.destination}, ${status(tr)}`
const live = computed(() => (props.trips[index.value] ? label(props.trips[index.value]) : ''))

const press = useLongPress()
function peek(id: string) { haptic('select'); emit('peek', id) }
const onContext = (id: string) => { if (!press.justFired()) peek(id) } // right click or the menu key; a long press already did
function onCover(e: MouseEvent, i: number, navigate: (e: MouseEvent) => void) {
  if (press.consumed()) { e.preventDefault(); return } // the click that ends a long press is not a tap
  if (i === motion.current()) { navigate(e); return } // the middle cover is a link
  e.preventDefault()
  motion.goTo(i)
}
/** Tabbing to a cover brings it to the middle (a mouse click does its own thing: it must not count as "already in the middle"). */
const onFocusCover = (e: FocusEvent, i: number) => { if ((e.target as HTMLElement).matches(':focus-visible')) motion.goTo(i) }
function turn(to: number) {
  const i = Math.min(Math.max(0, to), props.trips.length - 1)
  motion.goTo(i)
  const tr = props.trips[i]
  if (tr && stage.value?.contains(document.activeElement)) links.get(tr.id)?.focus({ preventScroll: true })
}
function onKey(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  const cur = motion.current()
  if (e.key === 'ArrowLeft') { e.preventDefault(); turn(cur - 1) }
  else if (e.key === 'ArrowRight') { e.preventDefault(); turn(cur + 1) }
  else if (e.key === 'Home') { e.preventDefault(); turn(0) }
  else if (e.key === 'End') { e.preventDefault(); turn(props.trips.length - 1) }
}

watch(() => props.selectedId, () => {
  if (motion.isDragging() || props.selectedId === lastEmitted) return
  motion.goTo(selIdx.value)
})
watch(() => props.trips.map((x) => x.id).join('|'), async () => {
  await nextTick()
  index.value = selIdx.value
  motion.jump(selIdx.value)
})

const arrow = 'press nudge-icon absolute top-1/2 z-[200] flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-card text-ink shadow-md outline-offset-2 transition-opacity focus-visible:outline-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-30'
</script>

<template>
  <div
    ref="stage" role="group" aria-roledescription="carousel" :aria-label="t('home.coverflow.label')" data-testid="trip-coverflow"
    class="relative isolate h-[440px] w-full select-none overflow-x-clip rounded-3xl" style="perspective: 1400px; touch-action: pan-y"
    @keydown="onKey"
  >
    <div
      v-for="(tr, i) in trips" :key="tr.id" :ref="setCover(tr.id)"
      class="absolute left-1/2 top-1/2 -ml-[150px] -mt-[190px] h-[380px] w-[300px] will-change-transform"
    >
      <RouterLink v-slot="{ href, navigate }" :to="{ name: 'today', params: { id: tr.id } }" custom>
        <a
          :ref="setLink(tr.id)" :href="href" :aria-label="label(tr)" :aria-current="i === index ? 'true' : undefined" draggable="false" :data-testid="`cover-${tr.id}`"
          class="block size-full cursor-pointer rounded-3xl no-underline outline-offset-4 focus-visible:outline-2 focus-visible:outline-ink"
          @click="onCover($event, i, navigate)" @pointerdown="press.arm($event, () => peek(tr.id))" @pointermove="press.move" @pointerup="press.cancel" @pointercancel="press.cancel" @pointerleave="press.cancel" @contextmenu.prevent="onContext(tr.id)" @focus="onFocusCover($event, i)"
        ><TripCover :trip="tr" :status="status(tr)" /></a>
      </RouterLink>
    </div>
    <button type="button" :class="[arrow, 'left-2']" :aria-label="t('home.coverflow.prev')" :disabled="index <= 0" data-testid="cover-prev" @click="turn(motion.current() - 1)">
      <PhCaretLeft :size="24" class="nudge nudge-back" aria-hidden="true" />
    </button>
    <button type="button" :class="[arrow, 'right-2']" :aria-label="t('home.coverflow.next')" :disabled="index >= trips.length - 1" data-testid="cover-next" @click="turn(motion.current() + 1)">
      <PhCaretRight :size="24" class="nudge nudge-next" aria-hidden="true" />
    </button>
    <p class="sr-only" aria-live="polite">{{ live }}</p>
  </div>
</template>
