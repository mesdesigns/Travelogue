<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Trip } from '@/types'
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
import { formatRangeWithYear } from '@/utils/dates'

// A trip as a cover on the desktop Home coverflow: the trip color with the code on top, destination and status underneath.
// Presentational: the coverflow moves, turns and fades it.
const props = defineProps<{ trip: Trip; status: string }>()
const { t } = useI18n()
const bg = computed(() => tripColor(props.trip))
const fg = computed(() => onColor(bg.value))
const range = computed(() => (props.trip.undated ? t('trips.noDates') : formatRangeWithYear(props.trip.start, props.trip.end)))
</script>

<template>
  <span class="relative flex size-full flex-col overflow-hidden rounded-3xl bg-card text-left shadow-[0_14px_32px_-10px_rgba(43,36,29,0.4)]">
    <span class="relative flex flex-[1.15] flex-col items-center justify-center gap-2 px-4 text-center" :style="{ background: bg, color: fg }">
      <span class="text-[4.5rem] font-extrabold leading-none" style="font-variation-settings: 'opsz' 96, 'wdth' 100">{{ trip.code }}</span>
      <span class="text-sm">{{ range }}</span>
      <span class="pointer-events-none absolute inset-0 shadow-[inset_0_-14px_18px_-10px_#00000026]" aria-hidden="true" />
    </span>
    <span class="flex flex-1 flex-col justify-center gap-1 border-t-2 border-dashed border-line px-5 py-4">
      <span class="line-clamp-2 text-2xl leading-tight text-ink">{{ trip.destination }}</span>
      <span class="text-sm text-muted">{{ status }}</span>
    </span>
  </span>
</template>
