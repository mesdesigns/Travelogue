<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTripsStore } from '@/stores/trips'
import { usePhotosStore } from '@/stores/photos'
import { travelStats } from '@/utils/travelStats'
import { todayISO } from '@/utils/dates'
import { CATEGORY_COLORS } from '@/utils/categories'

// "Your travels", the fourth page of the passport card: counted from the trips on this device (live trips and booklets).
const { t } = useI18n()
const store = useTripsStore()
const photos = usePhotosStore()
const id = useId()
const stats = computed(() => travelStats(store.trips, todayISO(), (id) => photos.byActivity.has(id)))
const tiles = computed(() => [
  { key: 'trips', value: stats.value.trips, label: t('you.stats.trips') },
  { key: 'places', value: stats.value.places, label: t('you.stats.places') },
  { key: 'days', value: stats.value.days, label: t('you.stats.days') },
  { key: 'stamped', value: stats.value.stamped, label: t('you.stats.stamped') },
  ...(stats.value.photos ? [{ key: 'photos', value: stats.value.photos, label: t('you.stats.photos') }] : []),
])
const top = computed(() => stats.value.categories.slice(0, 3))
const max = computed(() => Math.max(1, ...top.value.map((c) => c.count)))
</script>

<template>
  <section :aria-labelledby="id" class="flex flex-1 flex-col justify-center gap-3 px-6 pb-1 pt-5" data-testid="travel-stats">
    <h2 :id="id" class="text-sm font-medium">{{ t('you.stats.heading') }}</h2>
    <dl class="grid grid-cols-2 gap-2 text-on-dark-muted">
      <div
        v-for="(s, i) in tiles" :key="s.key" :data-stat="s.key"
        class="flex min-w-0 flex-col items-center gap-0.5 rounded-2xl bg-white/[.12] px-3 py-2.5" :class="i === tiles.length - 1 && tiles.length % 2 ? 'col-span-2' : ''"
      >
        <dt class="order-2 text-xs">{{ s.label }}</dt>
        <dd class="order-1 text-[1.5rem] font-semibold leading-tight text-on-accent">{{ s.value }}</dd>
      </div>
    </dl>
    <div>
      <h3 class="pb-1.5 text-sm font-medium">{{ t('you.stats.byTag') }}</h3>
      <ul v-if="top.length" class="flex flex-col gap-1.5">
        <li v-for="c in top" :key="c.category" class="flex flex-col gap-1">
          <span class="flex items-baseline justify-between gap-2 text-sm">
            <span class="truncate">{{ t(`planner.categories.${c.category}`) }}</span>
            <span class="shrink-0 tabular-nums text-on-dark-muted">{{ c.count }}</span>
          </span>
          <span class="h-1.5 overflow-hidden rounded-full bg-white/[.12]" aria-hidden="true">
            <span class="block h-full rounded-full" :style="{ width: `${Math.max(6, Math.round((c.count / max) * 100))}%`, background: CATEGORY_COLORS[c.category] }" />
          </span>
        </li>
      </ul>
      <p v-else class="text-sm text-on-dark-muted">{{ t('you.stats.empty') }}</p>
    </div>
  </section>
</template>
