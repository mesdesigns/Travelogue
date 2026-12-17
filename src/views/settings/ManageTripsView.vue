<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import ArchivedTripCard from '@/components/settings/ArchivedTripCard.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import { formatRange } from '@/components/settings/formatRange'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import type { PoolIdea, Trip } from '@/types'
import { colorKey, tripColor } from '@/utils/tripColor'
import { PhTrash } from '@phosphor-icons/vue'

// Figma: manage-trips (archived-trip-card list) and manage-trips-empty. Archived = trips concluded into a booklet.
const { t } = useI18n()
const trips = useTripsStore()
const router = useRouter()
const toast = useToastStore()
const archived = computed(() => trips.booklets)
const nameOf = (tr: Trip) => tr.destination.trim() || t('settings.trips.noName')

// ---- idea pool: ideas waiting for the next trip of their colour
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
              <button type="button" :aria-label="t('settings.pool.removeLabel', { title: i.title })" class="flex size-12 shrink-0 items-center justify-center rounded-lg text-ink active:bg-card-deep" @click="removeIdea(i)">
                <PhTrash :size="22" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </li>
      </ul>
    </SettingsSection>
  </SettingsPage>
</template>
