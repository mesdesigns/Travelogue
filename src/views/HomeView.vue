<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhCalendarBlank, PhUserCircle, PhPalette, PhPlus } from '@phosphor-icons/vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import RoundIconButton from '@/components/ui/RoundIconButton.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import TripWheel from '@/components/trip/TripWheel.vue'
import BetaBadge from '@/components/ui/BetaBadge.vue'
import BookletCard from '@/components/trip/BookletCard.vue'
import TripSheet from '@/components/trip/TripSheet.vue'
import TripTicket from '@/components/trip/TripTicket.vue'
import DesktopTopBar from '@/components/ui/DesktopTopBar.vue'
import { useInShell } from '@/composables/useShell'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import ProfileAvatar from '@/components/settings/ProfileAvatar.vue'
import { parseAvatar } from '@/utils/avatar'
import { formatRange } from '@/utils/dates'
import { orderTrips } from '@/utils/tripOrder'
import { haptic } from '@/utils/haptics'
import { useShortcutAction } from '@/composables/useShortcuts'

const { t } = useI18n()
const router = useRouter()
const trips = useTripsStore()
const settings = useSettingsStore()
const inShell = useInShell()
const photo = computed(() => parseAvatar(settings.state.profile.avatar).image)
const sheetOpen = ref(false)
useShortcutAction(() => { sheetOpen.value = true }) // desktop: N
const ordered = computed(() => orderTrips(trips.activeTrips, settings.state.wheelSort))
const byColor = computed(() => settings.state.wheelSort === 'color')
function toggleSort() { settings.state.wheelSort = byColor.value ? 'date' : 'color'; haptic('select') }

// Desktop: every trip is a ticket in a grid (the wheel is a touch gesture); status line like the wheel's label.
const status = (tr: (typeof trips.activeTrips)[number]) => {
  if (tr.undated) return t('home.noDates')
  const n = trips.daysToGo(tr)
  if (trips.isOngoing(tr)) return trips.dayCount(tr) > 1 ? t('home.dayOf', { day: 1 - n, total: trips.dayCount(tr) }) : t('home.today')
  return n > 0 ? t('home.daysToGo', n) : t('home.ended')
}
const openTrip = (id: string) => router.push({ name: 'today', params: { id } })
</script>

<template>
  <div class="flex min-h-dvh flex-col">
  <!-- Desktop (Figma): "Trips" top bar, booklets on the left, the trip wheel and Add trip on the right. -->
  <DesktopTopBar v-if="inShell" :title="t('home.trips')">
    <template #end>
      <button type="button" data-testid="add-trip" class="press nudge-icon flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-on-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" @click="sheetOpen = true">
        <PhPlus :size="20" class="nudge nudge-turn" aria-hidden="true" />{{ t('home.addTrip') }}
      </button>
    </template>
  </DesktopTopBar>
  <main v-if="inShell" class="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-12 px-10 pb-16 pt-8">
    <section class="flex flex-col gap-4" aria-labelledby="trips-h">
      <h2 id="trips-h" class="text-xl text-ink">{{ t('home.yourTrips') }}</h2>
      <EmptyStateCallout v-if="!trips.activeTrips.length" :title="t('home.emptyTitle')" :body="t('home.emptyBody')" />
      <ul v-else class="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-5" data-testid="trip-grid">
        <li v-for="tr in ordered" :key="tr.id">
          <RouterLink :to="{ name: 'today', params: { id: tr.id } }" class="press lift block rounded-3xl no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" :aria-label="`${tr.destination}, ${status(tr)}`">
            <TripTicket :trip="tr" :title="tr.destination" :detail="status(tr)" :subtitle="tr.undated ? t('home.noDates') : formatRange(tr.start, tr.end)" />
          </RouterLink>
        </li>
      </ul>
    </section>
    <section class="flex flex-col gap-4" aria-labelledby="booklets-h">
      <div class="flex items-center gap-2"><h2 id="booklets-h" class="text-xl text-ink">{{ t('home.recentBooklets') }}</h2><BetaBadge /></div>
      <div v-if="trips.booklets.length" data-testid="booklets" class="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
        <BookletCard v-for="b in trips.booklets" :key="b.id" :trip="b" />
      </div>
      <EmptyStateCallout v-else :title="t('home.noBookletsTitle')" :body="t('home.noBookletsBody')" />
    </section>
    <TripSheet :open="sheetOpen" mode="add" @close="sheetOpen = false" />
  </main>
  <main
    v-else
    class="safe-top flex min-h-dvh flex-col items-stretch gap-6 px-6 pb-32 min-[360px]:px-8"
  >
    <header class="flex flex-col gap-2">
      <div class="flex h-[42px] items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-3">
          <AppLogo :size="40" />
          <h1 class="min-w-0 font-display text-4xl leading-none text-ink">{{ t('common.app.name') }}</h1>
        </div>
        <RoundIconButton :label="t('home.settings')" @click="router.push({ name: 'settings' })">
          <ProfileAvatar v-if="photo" :avatar="settings.state.profile.avatar" :size="42" />
          <PhUserCircle v-else :size="42" weight="regular" class="text-ink" aria-hidden="true" />
        </RoundIconButton>
      </div>
      <h2 class="text-xl text-ink">{{ t('home.yourTrips') }}</h2>
    </header>

    <section class="flex flex-col gap-2">
      <EmptyStateCallout v-if="!trips.activeTrips.length" :title="t('home.emptyTitle')" :body="t('home.emptyBody')" />
      <TripWheel
        v-else
        :trips="ordered"
        :selected-id="trips.selected?.id ?? null"
        @select="trips.select"
        @open="openTrip"
      />
      <button
        v-if="trips.activeTrips.length > 1" type="button" data-testid="sort-toggle"
        class="press flex min-h-12 items-center gap-2 self-center rounded-full bg-card-deep px-4 text-sm text-ink"
        :aria-label="byColor ? t('home.sort.labelColor') : t('home.sort.labelDate')" @click="toggleSort"
      >
        <PhPalette v-if="byColor" :size="20" aria-hidden="true" /><PhCalendarBlank v-else :size="20" aria-hidden="true" />
        {{ byColor ? t('home.sort.color') : t('home.sort.date') }}
      </button>
      <ActionButton data-testid="add-trip" @click="sheetOpen = true">
        <template #icon><PhPlus :size="24" aria-hidden="true" /></template>
        {{ t('home.addTrip') }}
      </ActionButton>
    </section>

    <hr class="mx-2 h-px border-0 bg-line" />

    <section class="flex flex-col gap-4" aria-labelledby="booklets-h-m">
      <div class="flex items-center gap-2"><h2 id="booklets-h-m" class="text-xl text-ink">{{ t('home.recentBooklets') }}</h2><BetaBadge /></div>
      <div
        v-if="trips.booklets.length" data-testid="booklets"
        :class="'thin-scroll -mx-6 flex snap-x gap-2.5 overflow-x-auto px-6 py-3 min-[360px]:-mx-8 min-[360px]:px-8'"
      >
        <BookletCard v-for="b in trips.booklets" :key="b.id" :trip="b" />
      </div>
      <EmptyStateCallout v-else :title="t('home.noBookletsTitle')" :body="t('home.noBookletsBody')" />
    </section>

    <TripSheet :open="sheetOpen" mode="add" @close="sheetOpen = false" />
  </main>
  </div>
</template>
