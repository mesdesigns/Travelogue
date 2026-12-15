<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Trip } from '@/types'
import TripPill from './TripPill.vue'
import { formatRange } from '@/utils/dates'
import { useTripsStore } from '@/stores/trips'

// Figma: trip-wheel-carousel. Selected ticket is large and flat in the middle; neighbours shrink,
// tilt (+-6 / +-12 deg) and fade. Tap a neighbour or drag vertically to select; tap the selected one to open.
const props = defineProps<{ trips: Trip[]; selectedId: string | null }>()
const emit = defineEmits<{ select: [id: string]; open: [id: string] }>()
const { t } = useI18n()
const store = useTripsStore()
const uid = useId()

const CARD_H = 82 // px, pill height at full size
const PAD = 16
const OFFSETS = [0, 104, 203] // vertical distance of the centre of ring 0/1/2 from the middle
const SCALE = [1, 0.88, 0.76]
const OPACITY = [1, 0.7, 0.4]

const selIdx = computed(() => Math.max(0, props.trips.findIndex((x) => x.id === props.selectedId)))
const ext = computed(() => OFFSETS[Math.min(2, props.trips.length - 1)] ?? 0)
// symmetric, depends only on how many trips there are, so selecting never shifts the layout below
const height = computed(() => 2 * ext.value + CARD_H + 2 * PAD)

function style(i: number) {
  const d = i - selIdx.value
  const ring = Math.min(Math.abs(d), 2)
  const y = Math.sign(d) * OFFSETS[ring]
  const rot = -Math.sign(d) * Math.min(Math.abs(d), 2) * 6
  return {
    transform: `translateY(calc(-50% + ${y}px)) rotate(${rot}deg) scale(${SCALE[ring]})`,
    opacity: Math.abs(d) > 2 ? 0 : OPACITY[ring],
    zIndex: 10 - ring,
    pointerEvents: Math.abs(d) > 2 ? ('none' as const) : ('auto' as const),
    filter: d === 0 ? 'drop-shadow(0 8px 12px #00000024)' : undefined,
  }
}

const optionId = (id: string) => `${uid}-${id}`
const label = (tr: Trip) => {
  const n = store.daysToGo(tr)
  const status = store.isOngoing(tr)
    ? (store.dayCount(tr) > 1 ? t('home.dayOf', { day: 1 - n, total: store.dayCount(tr) }) : t('home.today'))
    : n > 0 ? t('home.daysToGo', n) : t('home.ended')
  return `${tr.destination}, ${status}, ${formatRange(tr.start, tr.end)}`
}

const box = ref<HTMLElement | null>(null)
function selectAt(i: number) {
  const tr = props.trips[Math.min(props.trips.length - 1, Math.max(0, i))]
  if (tr && tr.id !== props.selectedId) emit('select', tr.id)
}
function onKey(e: KeyboardEvent) {
  const k = e.key
  if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); selectAt(selIdx.value - 1) }
  else if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); selectAt(selIdx.value + 1) }
  else if (k === 'Home') { e.preventDefault(); selectAt(0) }
  else if (k === 'End') { e.preventDefault(); selectAt(props.trips.length - 1) }
  else if (k === 'Enter' || k === ' ') { e.preventDefault(); const tr = props.trips[selIdx.value]; if (tr) emit('open', tr.id) }
}

// vertical drag/swipe: every 48px moves the selection one step
let startY = 0, down = false, dragged = false
function onDown(e: PointerEvent) { if (e.button !== 0) return; down = true; dragged = false; startY = e.clientY }
function onMove(e: PointerEvent) {
  if (!down) return
  const dy = e.clientY - startY
  if (Math.abs(dy) >= 48) {
    dragged = true
    selectAt(selIdx.value + (dy < 0 ? 1 : -1))
    startY = e.clientY
  }
}
function onUp() { down = false; setTimeout(() => { dragged = false }) }
function onClickCard(tr: Trip) {
  if (dragged) return
  box.value?.focus({ preventScroll: true })
  if (tr.id === props.selectedId) emit('open', tr.id)
  else emit('select', tr.id)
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
    class="relative w-full touch-none select-none rounded-3xl"
    :style="{ height: `${height}px` }"
    @keydown="onKey"
    @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp" @pointerleave="onUp"
  >
    <div
      v-for="(tr, i) in trips"
      :id="optionId(tr.id)"
      :key="tr.id"
      role="option"
      :aria-selected="i === selIdx"
      :aria-label="label(tr)"
      :aria-describedby="i === selIdx ? `${uid}-hint` : undefined"
      class="absolute inset-x-0 top-1/2 cursor-pointer transition-[transform,opacity] duration-300 ease-out"
      :style="style(i)"
      @click="onClickCard(tr)"
    >
      <TripPill :trip="tr" />
    </div>
    <span :id="`${uid}-hint`" class="sr-only">{{ t('home.tripOpenHint') }}</span>
  </div>
</template>
