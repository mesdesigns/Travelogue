<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTripsStore } from '@/stores/trips'
import { travelStats } from '@/utils/travelStats'
import { todayISO } from '@/utils/dates'
import { CATEGORY_COLORS } from '@/utils/categories'

// "Your travels" on the You page: counted from the trips on this device (live trips and booklets).
const { t } = useI18n()
const store = useTripsStore()
const id = useId()
const stats = computed(() => travelStats(store.trips, todayISO()))
const tiles = computed(() => [
  { key: 'trips', value: stats.value.trips, label: t('you.stats.trips') },
  { key: 'places', value: stats.value.places, label: t('you.stats.places') },
  { key: 'days', value: stats.value.days, label: t('you.stats.days') },
  { key: 'stamped', value: stats.value.stamped, label: t('you.stats.stamped') },
  ...(stats.value.photos ? [{ key: 'photos', value: stats.value.photos, label: t('you.stats.photos') }] : []),
])
const max = computed(() => Math.max(1, ...stats.value.categories.map((c) => c.count)))
</script>

<template>
  <section :aria-labelledby="id" class="flex w-full flex-col gap-2" data-testid="travel-stats">
    <h2 :id="id" class="px-3 pt-3 text-sm font-medium text-muted">{{ t('you.stats.heading') }}</h2>
    <dl class="grid grid-cols-2 gap-2 text-on-dark-muted">
      <div
        v-for="(s, i) in tiles" :key="s.key" :data-stat="s.key"
        class="flex min-w-0 flex-col items-center gap-1 rounded-2xl bg-ink p-4" :class="i === tiles.length - 1 && tiles.length % 2 ? 'col-span-2' : ''"
      >
        <dt class="order-2 text-xs">{{ s.label }}</dt>
        <dd class="order-1 text-[1.875rem] font-semibold leading-tight">{{ s.value }}</dd>
      </div>
    </dl>
    <div class="rounded-2xl bg-card-deep p-4">
      <h3 class="pb-2 text-sm font-medium text-ink">{{ t('you.stats.byTag') }}</h3>
      <ul v-if="stats.categories.length" class="flex flex-col gap-2.5">
        <li v-for="c in stats.categories" :key="c.category" class="flex flex-col gap-1">
          <span class="flex items-baseline justify-between gap-2 text-sm text-ink">
            <span class="truncate">{{ t(`planner.categories.${c.category}`) }}</span>
            <span class="shrink-0 tabular-nums">{{ c.count }}</span>
          </span>
          <span class="h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
            <span class="block h-full rounded-full" :style="{ width: `${Math.max(6, Math.round((c.count / max) * 100))}%`, background: CATEGORY_COLORS[c.category] }" />
          </span>
        </li>
      </ul>
      <p v-else class="text-sm text-muted">{{ t('you.stats.empty') }}</p>
    </div>
  </section>
</template>
