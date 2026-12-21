<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import TripColorSwatches from '@/components/trip/TripColorSwatches.vue'
import { useSettingsStore } from '@/stores/settings'
import { useTripsStore } from '@/stores/trips'
import { TRIP_COLORS } from '@/types'
import { tripColor } from '@/utils/tripColor'

// Manage the colors you mixed: add, change and remove them (the same mixer as in the trip form), and see which trips wear which color.
const { t } = useI18n()
const settings = useSettingsStore()
const trips = useTripsStore()
const picked = ref<string>(settings.state.customColors[0] ?? (TRIP_COLORS[0] as string))
const nameOf = (tr: { destination: string; code: string }) => tr.destination.trim() || tr.code
/** Every color a trip wears right now (saved or not), with the trips that wear it. */
const usage = computed(() => {
  const m = new Map<string, string[]>()
  for (const tr of trips.trips) {
    const k = tripColor(tr)
    m.set(k, [...(m.get(k) ?? []), nameOf(tr)])
  }
  return [...m.entries()].map(([hex, names]) => ({ hex, names }))
})
</script>

<template>
  <SettingsPage :title="t('settings.colors.title')" back-to="/settings">
    <SettingsSection :label="t('settings.colors.mixTitle')" :note="t('settings.colors.mixNote')">
      <div class="rounded-3xl bg-card-deep p-4"><TripColorSwatches v-model="picked" /></div>
    </SettingsSection>
    <SettingsSection :label="t('settings.colors.usageTitle')" :note="t('settings.colors.usageNote')">
      <CalloutCard v-if="!usage.length" tight dashed>{{ t('settings.colors.noTrips') }}</CalloutCard>
      <ul v-else class="flex flex-col gap-2 pt-1" data-testid="color-usage">
        <li v-for="u in usage" :key="u.hex" class="flex min-h-12 items-center gap-3 rounded-xl bg-card px-3 py-2">
          <span class="size-6 shrink-0 rounded-full shadow-[inset_0_0_0_1px_#0000001f]" :style="{ background: u.hex }" aria-hidden="true" />
          <span class="min-w-0 flex-1 break-words text-base text-ink">{{ u.names.join(', ') }}</span>
          <span class="shrink-0 text-xs text-muted">{{ u.hex }}</span>
        </li>
      </ul>
    </SettingsSection>
  </SettingsPage>
</template>
