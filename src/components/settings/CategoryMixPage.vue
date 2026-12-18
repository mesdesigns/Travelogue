<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTripsStore } from '@/stores/trips'
import { categoryShares, travelStats } from '@/utils/travelStats'
import { todayISO } from '@/utils/dates'
import { CATEGORY_COLORS } from '@/utils/categories'

// Figma: passport-profile-card / category-mix. A donut of what you stamp, a legend, and the top tag in the middle.
const { t } = useI18n()
const trips = useTripsStore()
const shares = computed(() => categoryShares(travelStats(trips.trips, todayISO()).categories))
const top = computed(() => shares.value[0])

const R = 60, STROKE = 24, C = 2 * Math.PI * R, GAP = 2
const arcs = computed(() => {
  let offset = 0
  return shares.value.map((s) => {
    const len = (s.percent / 100) * C
    const arc = { ...s, dash: `${Math.max(0, len - (shares.value.length > 1 ? GAP : 0))} ${C}`, offset: -offset }
    offset += len
    return arc
  })
})
</script>

<template>
  <div class="flex flex-1 flex-col justify-center gap-3.5 px-6 pb-1 pt-5" data-testid="category-mix">
    <div class="flex items-center justify-between text-sm">
      <h2 class="font-medium">{{ t('you.mix.title') }}</h2>
      <p v-if="top" class="text-on-dark-muted">{{ t(`you.mix.persona.${top.category}`) }}</p>
    </div>
    <p v-if="!top" class="py-6 text-sm text-on-dark-muted">{{ t('you.mix.empty') }}</p>
    <div v-else class="flex items-center gap-5">
      <div class="relative size-32 shrink-0">
        <svg viewBox="0 0 144 144" class="size-full -rotate-90" role="img" :aria-label="t('you.mix.chart')">
          <circle cx="72" cy="72" :r="R" fill="none" stroke="currentColor" stroke-opacity=".12" :stroke-width="STROKE" />
          <circle
            v-for="a in arcs" :key="a.category" cx="72" cy="72" :r="R" fill="none" :stroke="CATEGORY_COLORS[a.category]"
            :stroke-width="STROKE" :stroke-dasharray="a.dash" :stroke-dashoffset="a.offset"
          />
        </svg>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
          <span class="font-display text-[1.575rem] leading-tight">{{ top.percent }}%</span>
          <span class="max-w-[4.5rem] text-center text-xs leading-tight lowercase text-on-dark-muted">{{ t(`planner.categories.${top.category}`) }}</span>
        </div>
      </div>
      <ul class="flex min-w-0 flex-1 flex-col gap-[5px] text-sm">
        <li v-for="s in shares" :key="s.category" class="flex items-center justify-between gap-2" :data-share="s.category">
          <span class="flex min-w-0 items-center gap-2">
            <span class="size-2.5 shrink-0 rounded-full" :style="{ background: CATEGORY_COLORS[s.category] }" aria-hidden="true" />
            <span class="min-w-0 leading-tight">{{ t(`planner.categories.${s.category}`) }}</span>
          </span>
          <span class="shrink-0 tabular-nums text-on-dark-muted">{{ s.percent }}%</span>
        </li>
      </ul>
    </div>
  </div>
</template>
