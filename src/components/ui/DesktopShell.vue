<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhSuitcaseSimple, PhGearSix } from '@phosphor-icons/vue'
import TripCodeBadge from '@/components/ui/TripCodeBadge.vue'
import SettingsMenu from '@/components/settings/SettingsMenu.vue'
import { useTripsStore } from '@/stores/trips'
import { formatRange } from '@/utils/dates'
import { orderTrips } from '@/utils/tripOrder'

// Figma: desktop shell. Sidebar (all trips, the trip list, settings); in settings a second column holds the settings menu.
const { t } = useI18n()
const route = useRoute()
const trips = useTripsStore()
const ordered = computed(() => orderTrips(trips.activeTrips, 'date')) // by date, like the sidebar in the Figma file
const inSettings = computed(() => route.path === '/you' || route.path.startsWith('/settings'))
const currentTripId = computed(() => (route.path.startsWith('/trip/') ? String(route.params.id ?? '') : ''))
const link = 'press flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-base text-ink no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink'
const range = (x: { start: string; end: string; undated?: boolean }) => (x.undated ? t('home.noDates') : formatRange(x.start, x.end))
</script>

<template>
  <div class="flex min-h-dvh items-start" data-testid="desktop-shell">
    <aside class="sticky top-0 flex h-dvh w-60 shrink-0 flex-col gap-4 overflow-y-auto border-r border-line bg-surface px-4 pb-4 pt-6" :aria-label="t('shell.sidebar')">
      <RouterLink to="/" class="px-3 font-display text-[26px] leading-tight text-ink no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink">{{ t('common.app.name') }}</RouterLink>
      <nav :aria-label="t('shell.main')" class="flex flex-col gap-4">
        <RouterLink to="/" :class="[link, route.name === 'home' && 'bg-card-deep/70']" :aria-current="route.name === 'home' ? 'page' : undefined" data-testid="sidebar-all-trips">
          <PhSuitcaseSimple :size="24" aria-hidden="true" />{{ t('shell.allTrips') }}
        </RouterLink>
        <section v-if="trips.activeTrips.length" :aria-label="t('shell.trips')">
          <h2 class="px-3 pb-1 text-sm font-medium text-muted">{{ t('shell.trips') }}</h2>
          <ul class="flex flex-col">
            <li v-for="x in ordered" :key="x.id">
              <RouterLink
                :to="{ name: 'today', params: { id: x.id } }" :class="[link, 'min-h-[48px] py-1.5', currentTripId === x.id && 'bg-card-deep/70']"
                :aria-current="currentTripId === x.id ? 'page' : undefined" data-testid="sidebar-trip"
              >
                <TripCodeBadge :code="x.code" :color-index="x.colorIndex" :color="x.color" :size="0.46" />
                <span class="flex min-w-0 flex-col leading-tight"><span class="truncate text-base">{{ x.destination }}</span><span class="truncate text-xs font-medium text-muted">{{ range(x) }}</span></span>
              </RouterLink>
            </li>
          </ul>
        </section>
      </nav>
      <RouterLink to="/settings" :class="[link, 'mt-auto', inSettings && 'bg-card-deep/70']" :aria-current="inSettings ? 'page' : undefined" data-testid="sidebar-settings">
        <PhGearSix :size="24" aria-hidden="true" />{{ t('shell.settings') }}
      </RouterLink>
    </aside>

    <div v-if="inSettings" class="sticky top-0 h-dvh w-[300px] shrink-0 overflow-y-auto border-r border-line px-4 pb-8 pt-4" data-testid="settings-column">
      <h2 class="px-3 pb-2 font-display text-3xl leading-tight text-ink">{{ t('shell.settings') }}</h2>
      <SettingsMenu />
    </div>

    <div class="flex min-h-dvh min-w-0 flex-1 flex-col"><slot /></div>
  </div>
</template>
