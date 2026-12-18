<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import worldMap from '@/assets/settings/world-map.svg'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import TextField from '@/components/ui/TextField.vue'
import { formatRange } from './formatRange'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { isValidPlace, resolvePlace, tripPlace, type Place } from '@/utils/places'
import { fromMap, MAP_H, MAP_W, onMap, toMap } from '@/utils/worldMap'
import { tripColor } from '@/utils/tripColor'
import { haptic } from '@/utils/haptics'

// Put a booklet on the travel map by hand: for destinations the name list does not know, or when the automatic spot is wrong.
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const trips = useTripsStore()
const toast = useToastStore()

const books = computed(() => trips.booklets)
const chosenId = ref('')
const chosen = computed(() => books.value.find((b) => b.id === chosenId.value))
const picked = ref<Place | null>(null)
const lat = ref(''), lon = ref('')
const mapEl = ref<HTMLElement | null>(null)

watch(() => props.open, (o) => {
  if (!o) return
  const first = books.value.find((b) => !tripPlace(b)) ?? books.value[0]
  chosenId.value = first?.id ?? ''
}, { immediate: true })
watch(chosen, (b) => { setPicked(b ? tripPlace(b) : null) }, { immediate: true })

function setPicked(p: Place | null) { picked.value = p; lat.value = p ? String(p.lat) : ''; lon.value = p ? String(p.lon) : '' }
const dot = computed(() => (picked.value ? toMap(picked.value) : null))
const onPicture = computed(() => !!dot.value && onMap(dot.value))
const isManual = computed(() => isValidPlace(chosen.value?.place))
const hasAuto = (b: { destination: string }) => !!resolvePlace(b.destination)

function tap(e: PointerEvent | MouseEvent) {
  const r = mapEl.value?.getBoundingClientRect(); if (!r || !r.width) return
  setPicked(fromMap(((e.clientX - r.left) / r.width) * MAP_W, ((e.clientY - r.top) / r.height) * MAP_H))
  haptic('tick')
}
function typed() {
  const a = Number(lat.value), o = Number(lon.value)
  if (lat.value.trim() !== '' && lon.value.trim() !== '' && isValidPlace({ lat: a, lon: o })) picked.value = { lat: a, lon: o }
}
function nudge(e: KeyboardEvent) {
  const step = e.shiftKey ? 10 : 2
  const d: Record<string, [number, number]> = { ArrowUp: [step, 0], ArrowDown: [-step, 0], ArrowLeft: [0, -step], ArrowRight: [0, step] }
  if (!(e.key in d)) return
  e.preventDefault()
  const from = picked.value ?? { lat: 20, lon: 0 }
  setPicked({ lat: Math.max(-80, Math.min(83, from.lat + d[e.key][0])), lon: Math.max(-180, Math.min(180, from.lon + d[e.key][1])) })
}
function save() {
  const b = chosen.value; if (!b || !picked.value || !isValidPlace(picked.value)) return
  trips.setPlace(b.id, picked.value)
  toast.show(t('settings.map.saved', { name: b.destination }))
  haptic('success')
  emit('close')
}
function useAuto() {
  const b = chosen.value; if (!b) return
  trips.setPlace(b.id, undefined)
  toast.show(t('settings.map.autoDone', { name: b.destination }))
  setPicked(tripPlace(b))
}
const status = (b: { destination: string; place?: unknown }) => (isValidPlace(b.place) ? t('settings.map.manual') : hasAuto(b) ? t('settings.map.current') : t('settings.map.notFound'))
</script>

<template>
  <BottomSheet :open="open && books.length > 0" :title="t('settings.map.sheetTitle')" @close="emit('close')">
    <div class="flex flex-col gap-5 pb-2">
      <h2 class="font-display text-[1.75rem] leading-none text-ink">{{ t('settings.map.sheetTitle') }}</h2>

      <div role="radiogroup" :aria-label="t('settings.map.pick')" class="flex max-h-44 flex-col gap-1 overflow-y-auto thin-scroll">
        <button
          v-for="b in books" :key="b.id" type="button" role="radio" :aria-checked="chosenId === b.id" :tabindex="chosenId === b.id ? 0 : -1"
          class="press flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left" :class="chosenId === b.id ? 'bg-ink text-on-accent' : 'bg-card-deep text-ink'"
          @click="chosenId = b.id"
        >
          <span class="size-3.5 shrink-0 rounded-full border-2 border-white" :style="{ background: tripColor(b) }" aria-hidden="true" />
          <span class="flex min-w-0 flex-1 flex-col"><span class="truncate text-base">{{ b.destination }}</span><span class="text-xs opacity-80">{{ formatRange(b.start, b.end) }} · {{ status(b) }}</span></span>
        </button>
      </div>

      <div
        ref="mapEl" tabindex="0" role="application" :aria-label="t('settings.map.mapLabel')"
        class="relative w-full cursor-crosshair touch-manipulation overflow-hidden rounded-2xl bg-accent outline-offset-2" :style="{ aspectRatio: `${MAP_W} / ${MAP_H}` }"
        data-testid="place-map" @click="tap" @keydown="nudge"
      >
        <img :src="worldMap" alt="" class="pointer-events-none absolute inset-0 size-full" draggable="false" />
        <span v-if="dot && onPicture" class="map-pin pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_#0006,0_1px_4px_#0006]" :style="{ left: `${(dot.x / MAP_W) * 100}%`, top: `${(dot.y / MAP_H) * 100}%`, background: chosen ? tripColor(chosen) : '#fff' }" data-testid="place-pin" />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <TextField v-model="lat" :label="t('settings.map.lat')" inputmode="numeric" type="text" autocapitalize="none" :spellcheck="false" name="place-lat" @update:model-value="typed" />
        <TextField v-model="lon" :label="t('settings.map.lon')" inputmode="numeric" type="text" autocapitalize="none" :spellcheck="false" name="place-lon" @update:model-value="typed" />
      </div>

      <button type="button" class="press min-h-12 rounded-xl bg-ink px-5 text-base text-on-accent disabled:opacity-50" :disabled="!picked || !isValidPlace(picked)" data-testid="place-save" @click="save">{{ t('settings.map.save') }}</button>
      <button v-if="isManual" type="button" class="min-h-12 self-center px-3 text-base underline underline-offset-4" @click="useAuto">{{ t('settings.map.auto') }}</button>
      <button type="button" class="min-h-12 self-center px-3 text-base text-muted" @click="emit('close')">{{ t('settings.map.close') }}</button>
    </div>
  </BottomSheet>
</template>
