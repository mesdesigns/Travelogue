<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import ArchivedTripCard from '@/components/settings/ArchivedTripCard.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import { formatRange } from '@/components/settings/formatRange'
import TripColorSwatches from '@/components/trip/TripColorSwatches.vue'
import { useSettingsStore } from '@/stores/settings'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { TRIP_COLORS, type PoolIdea, type Trip } from '@/types'
import { colorKey, tripColor } from '@/utils/tripColor'
import { PhTrash } from '@phosphor-icons/vue'

// Figma: manage-trips (archived-trip-card list) and manage-trips-empty. Archived = trips concluded into a booklet.
// Also home of the trip colors (mixer + who wears what) and the idea drawer, which is grouped by color.
const { t } = useI18n()
const trips = useTripsStore()
const settings = useSettingsStore()
const router = useRouter()
const toast = useToastStore()
const archived = computed(() => trips.booklets)
const nameOf = (tr: Trip) => tr.destination.trim() || t('settings.trips.noName')

// ---- colors: the mixer (same as in the trip form) and every color a trip wears right now, with the trips that wear it
const picked = ref<string>(settings.state.customColors[0] ?? (TRIP_COLORS[0] as string))
const colorUsage = computed(() => {
  const m = new Map<string, string[]>()
  for (const tr of trips.trips) {
    const k = tripColor(tr)
    m.set(k, [...(m.get(k) ?? []), tr.destination.trim() || tr.code])
  }
  return [...m.entries()].map(([hex, names]) => ({ hex, names }))
})

function onRecolor(from: string, to: string) {
  const savedBefore = [...settings.state.customColors]
  settings.replaceColor(from, to)
  const { count, undo } = trips.recolor(from, to)
  toast.show(t('settings.colors.changed', count), { undo: () => {
    undo()
    settings.state.customColors = savedBefore; picked.value = from
  } })
}

// ---- idea pool: ideas waiting for the next trip of their color
const poolGroups = computed(() => {
  const map = new Map<string, PoolIdea[]>()
  for (const i of trips.pool) map.set(colorKey(i), [...(map.get(colorKey(i)) ?? []), i])
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([key, ideas]) => ({ key, ideas, color: tripColor(ideas[0]), colorIndex: ideas[0].colorIndex }))
})
function removeIdea(i: PoolIdea) {
  const gone = trips.removePoolIdea(i.id); if (!gone) return
  toast.show(t('settings.pool.removed', { title: gone.title }), { undo: () => trips.restorePoolIdeas([gone]) })
}
function clearColor(key: string) {
  const gone = trips.clearPool(key); if (!gone.length) return
  toast.show(t('settings.pool.clearedColor', gone.length), { undo: () => trips.restorePoolIdeas(gone) })
}

function restore(tr: Trip) {
  const booklet = trips.restoreTrip(tr.id); if (!booklet) return
  toast.show(t('settings.trips.restored', { name: nameOf(tr) }), { undo: () => trips.setBooklet(tr.id, booklet) })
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
          v-for="tr in archived" :key="tr.id" :name="nameOf(tr)" :dates="formatRange(tr.start, tr.end)" :color-index="tr.colorIndex" :color="tr.color"
          @view="router.push({ name: 'booklet', params: { id: tr.id } })" @restore="restore(tr)" @delete="remove(tr)"
        />
      </ul>
      <CalloutCard v-else tight dashed>{{ t('settings.trips.empty') }}</CalloutCard>
    </SettingsSection>

    <SettingsSection :label="t('settings.colors.mixTitle')" :note="t('settings.colors.mixNote')">
      <div class="rounded-3xl bg-card-deep p-4"><TripColorSwatches v-model="picked" manage @recolor="onRecolor" /></div>
    </SettingsSection>
    <SettingsSection :label="t('settings.colors.usageTitle')" :note="t('settings.colors.usageNote')">
      <CalloutCard v-if="!colorUsage.length" tight dashed>{{ t('settings.colors.noTrips') }}</CalloutCard>
      <ul v-else class="flex flex-col gap-2 pt-1" data-testid="color-usage">
        <li v-for="u in colorUsage" :key="u.hex" class="flex min-h-12 items-center gap-3 rounded-xl bg-card px-3 py-2">
          <span class="size-6 shrink-0 rounded-full shadow-[inset_0_0_0_1px_#0000001f]" :style="{ background: u.hex }" aria-hidden="true" />
          <span class="min-w-0 flex-1 break-words text-base text-ink">{{ u.names.join(', ') }}</span>
          <span class="shrink-0 text-xs text-muted">{{ u.hex }}</span>
        </li>
      </ul>
    </SettingsSection>

    <SettingsSection :label="t('settings.pool.title')" :note="t('settings.pool.note')">
      <CalloutCard v-if="!poolGroups.length" tight dashed>{{ t('settings.pool.empty') }}</CalloutCard>
      <ul v-else class="flex flex-col gap-3 pt-1" data-testid="idea-pool">
        <li v-for="g in poolGroups" :key="g.key" class="flex flex-col gap-1 rounded-xl bg-card p-3" :data-color="g.colorIndex">
          <div class="flex items-center gap-2">
            <span class="size-3 shrink-0 rounded-full" :style="{ background: g.color }" aria-hidden="true" />
            <h3 class="min-w-0 flex-1 text-base font-medium text-ink">{{ t('settings.pool.group', g.ideas.length) }}</h3>
            <button type="button" class="flex min-h-12 items-center rounded-lg px-3 text-sm text-danger underline underline-offset-4" @click="clearColor(g.key)">{{ t('settings.pool.clear') }}</button>
          </div>
          <ul class="flex flex-col">
            <li v-for="i in g.ideas" :key="i.id" class="flex items-center gap-2 border-t border-line/60">
              <div class="flex min-w-0 flex-1 flex-col py-2">
                <span class="break-words text-base text-ink">{{ i.title }}</span>
                <span class="text-xs text-muted">{{ t(`planner.categories.${i.category}`) }} · {{ t('settings.pool.from', { name: i.from }) }}</span>
              </div>
              <button type="button" :aria-label="t('settings.pool.removeLabel', { title: i.title })" class="press flex size-12 shrink-0 items-center justify-center rounded-lg text-ink" @click="removeIdea(i)">
                <PhTrash :size="22" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </li>
      </ul>
    </SettingsSection>
  </SettingsPage>
</template>
