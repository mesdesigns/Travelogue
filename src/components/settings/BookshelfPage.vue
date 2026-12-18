<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTripsStore } from '@/stores/trips'
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
import { spineHeight } from '@/utils/bookshelf'
import type { Trip } from '@/types'

// Figma: passport-profile-card / bookshelf. Every booklet stands on the shelf as a spine in its trip color;
// trips that are still being planned stand there as dashed outlines. Seven spines to a shelf.
const { t } = useI18n()
const trips = useTripsStore()
const PER_SHELF = 7
const items = computed(() => [
  ...trips.booklets.map((trip) => ({ trip, upcoming: false })),
  ...trips.activeTrips.map((trip) => ({ trip, upcoming: true })),
])
const shelves = computed(() => {
  const rows: typeof items.value[] = []
  for (let i = 0; i < items.value.length; i += PER_SHELF) rows.push(items.value.slice(i, i + PER_SHELF))
  return rows
})
const bg = (trip: Trip) => tripColor(trip)
</script>

<template>
  <div class="flex flex-1 flex-col justify-center gap-3.5 px-6 pb-1 pt-5" data-testid="bookshelf">
    <div class="flex items-center justify-between text-sm">
      <h2 class="font-medium">{{ t('you.shelf.title') }}</h2>
      <p class="text-on-dark-muted" data-testid="shelf-count">{{ t('you.shelf.count', trips.booklets.length) }}</p>
    </div>
    <p v-if="!items.length" class="py-6 text-sm text-on-dark-muted">{{ t('you.shelf.empty') }}</p>
    <ul v-for="(row, r) in shelves" :key="r" class="relative flex min-h-[76px] items-end gap-[10px] border-b-[6px] border-white/[.22] pb-0" style="border-bottom-left-radius: 3px; border-bottom-right-radius: 3px">
      <li
        v-for="{ trip, upcoming } in row" :key="trip.id"
        class="relative flex w-9 shrink-0 items-center justify-center overflow-hidden rounded-t-[4px]"
        :class="upcoming ? 'rounded-b-[4px] border-[1.5px] border-dashed border-on-accent opacity-60' : ''"
        :style="{ height: `${spineHeight(trip.id)}px`, ...(upcoming ? { marginBottom: '0' } : { background: bg(trip), color: onColor(bg(trip)) }) }"
        :data-upcoming="upcoming || undefined"
      >
        <template v-if="!upcoming">
          <span class="absolute inset-x-0 top-2 h-0.5 bg-current opacity-45" aria-hidden="true" />
          <span class="absolute inset-x-0 bottom-2 h-0.5 bg-current opacity-45" aria-hidden="true" />
        </template>
        <span class="text-xs font-medium [text-orientation:mixed] [writing-mode:vertical-rl] rotate-180" aria-hidden="true">{{ trip.code }}</span>
        <span class="sr-only">{{ t(upcoming ? 'you.shelf.upcoming' : 'you.shelf.booklet', { destination: trip.destination }) }}</span>
      </li>
    </ul>
  </div>
</template>
