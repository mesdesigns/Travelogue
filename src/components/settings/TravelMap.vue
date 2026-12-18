<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import worldMap from '@/assets/settings/world-map.svg'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import PlaceSheet from './PlaceSheet.vue'
import { formatRange } from './formatRange'
import { useTripsStore } from '@/stores/trips'
import { tripPlace } from '@/utils/places'
import { tripColor } from '@/utils/tripColor'
import { MAP_H, MAP_W, toMap, onMap } from '@/utils/worldMap'
import { haptic } from '@/utils/haptics'
import type { Trip } from '@/types'

// The passport map on top of Settings (Beta): every concluded trip is a dot on the world map; tapping it opens that booklet.
// Dots that would overlap on a phone merge into one dot with a count that opens a short list.
defineProps<{ rounded?: 'all' | 'top'; bare?: boolean }>()
const { t } = useI18n()
const trips = useTripsStore()
const router = useRouter()

const box = ref<HTMLElement | null>(null)
const width = ref(0)
let ro: ResizeObserver | undefined
onMounted(() => {
  const el = box.value; if (!el) return
  width.value = el.clientWidth
  ro = new ResizeObserver(() => { width.value = el.clientWidth })
  ro.observe(el)
})
onBeforeUnmount(() => ro?.disconnect())

interface Dot { trip: Trip; x: number; y: number } // map units
const placed = computed<Dot[]>(() => trips.booklets.flatMap((trip) => {
  const p = tripPlace(trip); if (!p) return []
  const pt = toMap(p)
  return onMap(pt) ? [{ trip, ...pt }] : []
}))
const unplaced = computed(() => trips.booklets.length - placed.value.length)

const MERGE_PX = 26
interface Marker { key: string; x: number; y: number; trips: Trip[] }
const markers = computed<Marker[]>(() => {
  const k = width.value / MAP_W || 1
  const list: { x: number; y: number; trips: Trip[] }[] = []
  for (const d of [...placed.value].sort((a, b) => a.x - b.x)) {
    const near = list.find((m) => Math.hypot((m.x - d.x) * k, (m.y - d.y) * k) < MERGE_PX)
    if (near) { near.x = (near.x * near.trips.length + d.x) / (near.trips.length + 1); near.y = (near.y * near.trips.length + d.y) / (near.trips.length + 1); near.trips.push(d.trip) }
    else list.push({ x: d.x, y: d.y, trips: [d.trip] })
  }
  return list.map((m) => ({ ...m, key: m.trips.map((x) => x.id).join('+') }))
})

const range = (tr: Trip) => formatRange(tr.start, tr.end)
const group = ref<Trip[] | null>(null)
function open(m: Marker) {
  haptic('select')
  if (m.trips.length === 1) router.push({ name: 'booklet', params: { id: m.trips[0].id } })
  else group.value = m.trips
}
function goTo(tr: Trip) { group.value = null; router.push({ name: 'booklet', params: { id: tr.id } }) }
const placing = ref(false)
</script>

<template>
  <section class="relative flex flex-col gap-2 overflow-hidden p-3 text-on-accent" :class="bare ? '' : ['bg-accent', rounded === 'all' ? 'rounded-3xl' : 'rounded-t-3xl']" aria-labelledby="travel-map-title" data-testid="travel-map">
    <div class="flex items-center gap-2 px-1">
      <h2 id="travel-map-title" class="text-sm font-medium">{{ t('settings.map.title') }}</h2>
      <span class="rounded-full bg-bg px-2 py-0.5 text-xs font-semibold text-ink" data-testid="map-beta" :title="t('settings.map.betaNote')">{{ t('settings.map.beta') }}</span>
    </div>
    <div ref="box" class="relative w-full select-none" :style="{ aspectRatio: `${MAP_W} / ${MAP_H}` }">
      <img :src="worldMap" alt="" class="absolute inset-0 size-full" draggable="false" />
      <button
        v-for="(m, i) in markers" :key="m.key" type="button"
        class="map-dot press absolute flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-offset-0"
        :style="{ left: `${(m.x / MAP_W) * 100}%`, top: `${(m.y / MAP_H) * 100}%`, '--i': i }"
        :aria-label="m.trips.length === 1 ? t('settings.map.dotLabel', { destination: m.trips[0].destination, dates: range(m.trips[0]) }) : t('settings.map.cluster', { n: m.trips.length })"
        :data-testid="m.trips.length === 1 ? 'map-dot' : 'map-cluster'" :data-trip="m.trips.map((x) => x.id).join(',')"
        @click="open(m)"
      >
        <span v-if="m.trips.length === 1" class="size-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_#0006,0_1px_4px_#0006]" :style="{ background: tripColor(m.trips[0]) }" aria-hidden="true" />
        <span v-else class="flex size-6 items-center justify-center rounded-full border-2 border-white bg-ink text-xs font-bold text-on-accent shadow-[0_1px_4px_#0006]" aria-hidden="true">{{ m.trips.length }}</span>
      </button>
    </div>
    <p v-if="!trips.booklets.length" class="px-1 pb-1 text-xs text-on-accent/90">{{ t('settings.map.empty') }}</p>
    <div v-else class="flex items-center justify-between gap-2 px-1">
      <p class="min-w-0 flex-1 text-xs text-on-accent/90" role="status">{{ unplaced ? t('settings.map.unplaced', unplaced) : t('settings.map.betaNote') }}</p>
      <button type="button" class="min-h-12 shrink-0 px-2 text-sm underline underline-offset-4" data-testid="map-place" @click="placing = true">{{ unplaced ? t('settings.map.place') : t('settings.map.adjust') }}</button>
    </div>

    <BottomSheet :open="!!group" :title="t('settings.map.clusterTitle')" @close="group = null">
      <h2 class="mb-4 font-display text-2xl text-ink">{{ t('settings.map.clusterTitle') }}</h2>
      <ul class="flex flex-col pb-2">
        <li v-for="tr in group ?? []" :key="tr.id" class="border-t border-line first:border-t-0">
          <button type="button" class="press flex min-h-14 w-full items-center gap-3 py-2 text-left" @click="goTo(tr)">
            <span class="size-3.5 shrink-0 rounded-full" :style="{ background: tripColor(tr) }" aria-hidden="true" />
            <span class="flex min-w-0 flex-1 flex-col"><span class="truncate text-base text-ink">{{ tr.destination }}</span><span class="text-xs text-muted">{{ range(tr) }}</span></span>
          </button>
        </li>
      </ul>
    </BottomSheet>
    <PlaceSheet :open="placing" @close="placing = false" />
  </section>
</template>
