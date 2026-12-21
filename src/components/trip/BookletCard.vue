<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Trip } from '@/types'
import { formatRange } from '@/utils/dates'

// Figma: booklet-card. Cover image when the booklet has one, otherwise a neutral placeholder block.
const props = defineProps<{ trip: Trip }>()
const { t } = useI18n()
const range = computed(() => formatRange(props.trip.start, props.trip.end))
</script>

<template>
  <RouterLink
    :to="{ name: 'booklet', params: { id: trip.id } }"
    :aria-label="t('home.booklet', { destination: trip.destination, dates: range })"
    class="relative flex h-[271px] w-[229px] desktop:aspect-[229/271] desktop:h-auto desktop:w-full shrink-0 snap-start flex-col gap-3 overflow-hidden rounded-lg bg-accent p-4 text-bg no-underline"
  >
    <span class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-white/10">
      <img v-if="trip.booklet?.cover" :src="trip.booklet.cover" :alt="t('home.bookletCoverAlt', { destination: trip.destination })" class="absolute inset-0 size-full object-cover" draggable="false" />
      <span v-else aria-hidden="true" class="line-clamp-2 break-words px-4 text-center font-display text-xl text-card-deep">{{ trip.destination }}</span>
    </span>
    <span class="flex min-w-0 flex-col gap-1">
      <span class="text-xs text-line">{{ range }}</span>
      <span class="truncate text-sm text-bg">{{ trip.destination }}</span>
    </span>
    <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_-22px_22px_#00000026,inset_0_-5px_12px_#0000002b]" />
  </RouterLink>
</template>
