<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import ArchivedTripCard from '@/components/settings/ArchivedTripCard.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import { formatRange } from '@/components/settings/formatRange'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import type { Trip } from '@/types'

// Figma: manage-trips (archived-trip-card list) and manage-trips-empty. Archived = trips concluded into a booklet.
const { t } = useI18n()
const trips = useTripsStore()
const toast = useToastStore()
const archived = computed(() => trips.booklets)
const nameOf = (tr: Trip) => tr.destination.trim() || t('settings.trips.noName')

function restore(tr: Trip) {
  const t0 = trips.byId(tr.id); if (!t0) return
  const booklet = t0.booklet
  t0.booklet = undefined
  toast.show(t('settings.trips.restored', { name: nameOf(tr) }), { undo: () => { const x = trips.byId(tr.id); if (x) x.booklet = booklet } })
}
function remove(tr: Trip) {
  const snapshot = JSON.parse(JSON.stringify(tr)) as Trip
  trips.deleteTrip(tr.id)
  toast.show(t('settings.trips.deleted', { name: nameOf(tr) }), { undo: () => { trips.trips.push(snapshot) } })
}
</script>

<template>
  <SettingsPage :title="t('settings.trips.title')" back-to="/settings">
    <SettingsSection :label="t('settings.trips.archived')" :note="archived.length ? t('settings.trips.deleteNote') : undefined">
      <ul v-if="archived.length" class="flex flex-col gap-3 pt-1">
        <ArchivedTripCard
          v-for="tr in archived" :key="tr.id" :name="nameOf(tr)" :dates="formatRange(tr.start, tr.end)" :color-index="tr.colorIndex"
          @restore="restore(tr)" @delete="remove(tr)"
        />
      </ul>
      <CalloutCard v-else tight>{{ t('settings.trips.empty') }}</CalloutCard>
    </SettingsSection>
  </SettingsPage>
</template>
