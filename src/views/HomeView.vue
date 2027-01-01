<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhCalendarBlank, PhUserCircle, PhPalette, PhPlus, PhSuitcaseRolling, PhBookOpen } from '@phosphor-icons/vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import RoundIconButton from '@/components/ui/RoundIconButton.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import TripWheel from '@/components/trip/TripWheel.vue'
import BetaBadge from '@/components/ui/BetaBadge.vue'
import BookletCard from '@/components/trip/BookletCard.vue'
import TripSheet from '@/components/trip/TripSheet.vue'
import TripQuickInfo from '@/components/trip/TripQuickInfo.vue'
import HappeningNow from '@/components/trip/HappeningNow.vue'
import { useClock } from '@/composables/useClock'
import { liveTrip } from '@/utils/planner'
import TripCoverflow from '@/components/trip/TripCoverflow.vue'
import DesktopTopBar from '@/components/ui/DesktopTopBar.vue'
import { useInShell } from '@/composables/useShell'
import { useLayout } from '@/composables/useLayout'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import ProfileAvatar from '@/components/settings/ProfileAvatar.vue'
import { parseAvatar } from '@/utils/avatar'
import { orderTrips } from '@/utils/tripOrder'
import { haptic } from '@/utils/haptics'
import { useShortcutAction } from '@/composables/useShortcuts'

const { t } = useI18n()
const router = useRouter()
const trips = useTripsStore()
const settings = useSettingsStore()
const inShell = useInShell()
const { isTablet } = useLayout() // tablet: the desktop home (ticket grid), with the phone header
const photo = computed(() => parseAvatar(settings.state.profile.avatar).image)
const sheetOpen = ref(false)
const peekId = ref<string | null>(null) // press and hold on a ticket: quick info
const peeked = computed(() => (peekId.value ? trips.byId(peekId.value) : undefined))
useShortcutAction(() => { sheetOpen.value = true }) // desktop: N
const ordered = computed(() => orderTrips(trips.activeTrips, settings.state.wheelSort))
// the trip being travelled today is pinned above the rest, and leaves the wheel to the others
const now = useClock()
const live = computed(() => liveTrip(trips.activeTrips, now.value))
const others = computed(() => ordered.value.filter((x) => x.id !== live.value?.id))
const tripsTitle = computed(() => t(live.value ? 'home.otherTrips' : 'home.yourTrips'))
const byColor = computed(() => settings.state.wheelSort === 'color')
function toggleSort() { settings.state.wheelSort = byColor.value ? 'date' : 'color'; haptic('select') }

const openTrip = (id: string) => router.push({ name: 'days', params: { id } })
</script>

<template>
  <div class="flex min-h-dvh flex-col">
  <!-- Desktop: "Trips" top bar with Add trip, the trips as a coverflow in the middle, booklets underneath. -->
  <DesktopTopBar v-if="inShell" :title="t('home.trips')">
    <template #end>
      <button type="button" data-testid="add-trip" class="press nudge-icon flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-on-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" @click="sheetOpen = true">
        <PhPlus :size="20" class="nudge nudge-turn" aria-hidden="true" />{{ t('home.addTrip') }}
      </button>
    </template>
  </DesktopTopBar>
  <main v-if="inShell" class="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-16 px-10 pb-24 pt-12">
    <HappeningNow v-if="live" :trip="live" :now="now" class="w-full max-w-[420px]" @open="openTrip(live.id)" @peek="peekId = live.id" />
    <section v-if="!live || others.length" class="flex flex-col gap-5" aria-labelledby="trips-h">
      <h2 id="trips-h" class="text-xl text-ink">{{ tripsTitle }}</h2>
      <EmptyStateCallout v-if="!trips.activeTrips.length" :icon="PhSuitcaseRolling" :title="t('home.emptyTitle')" :body="t('home.emptyBody')" />
      <TripCoverflow v-else :trips="others" :selected-id="trips.selected?.id ?? null" @select="trips.select" @peek="peekId = $event" />
    </section>
    <section class="flex flex-col gap-5" aria-labelledby="booklets-h">
      <div class="flex items-center gap-2"><h2 id="booklets-h" class="text-xl text-ink">{{ t('home.recentBooklets') }}</h2><BetaBadge /></div>
      <div v-if="trips.booklets.length" data-testid="booklets" class="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
        <BookletCard v-for="b in trips.booklets" :key="b.id" :trip="b" />
      </div>
      <EmptyStateCallout v-else :icon="PhBookOpen" :title="t('home.noBookletsTitle')" :body="t('home.noBookletsBody')" />
    </section>
    <TripSheet :open="sheetOpen" mode="add" @close="sheetOpen = false" />
    <TripQuickInfo :trip="peeked" @close="peekId = null" />
  </main>
  <main v-else-if="isTablet" class="safe-top flex min-h-dvh flex-col gap-12 px-8 pb-24" data-testid="tablet-home">
    <header class="flex flex-col gap-2">
      <div class="flex h-[42px] items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-3">
          <AppLogo :size="40" class="shrink-0" />
          <h1 class="min-w-0 truncate font-display text-4xl leading-none text-ink">{{ t('common.app.name') }}</h1>
        </div>
        <div class="flex items-center gap-3">
          <button type="button" data-testid="add-trip" class="press nudge-icon flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-on-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" @click="sheetOpen = true">
            <PhPlus :size="20" class="nudge nudge-turn" aria-hidden="true" />{{ t('home.addTrip') }}
          </button>
          <RoundIconButton :label="t('home.settings')" @click="router.push({ name: 'settings' })">
            <ProfileAvatar v-if="photo" :avatar="settings.state.profile.avatar" :size="42" />
            <PhUserCircle v-else :size="42" weight="regular" class="text-ink" aria-hidden="true" />
          </RoundIconButton>
        </div>
      </div>
    </header>
    <HappeningNow v-if="live" :trip="live" :now="now" class="w-full max-w-[420px]" @open="openTrip(live.id)" @peek="peekId = live.id" />
    <section v-if="!live || others.length" class="flex flex-col gap-5" aria-labelledby="trips-h-t">
      <h2 id="trips-h-t" class="text-xl text-ink">{{ tripsTitle }}</h2>
      <EmptyStateCallout v-if="!trips.activeTrips.length" :icon="PhSuitcaseRolling" :title="t('home.emptyTitle')" :body="t('home.emptyBody')" />
      <TripCoverflow v-else :trips="others" :selected-id="trips.selected?.id ?? null" @select="trips.select" @peek="peekId = $event" />
    </section>
    <section class="flex flex-col gap-5" aria-labelledby="booklets-h-t">
      <div class="flex items-center gap-2"><h2 id="booklets-h-t" class="text-xl text-ink">{{ t('home.recentBooklets') }}</h2><BetaBadge /></div>
      <div v-if="trips.booklets.length" data-testid="booklets" class="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
        <BookletCard v-for="b in trips.booklets" :key="b.id" :trip="b" />
      </div>
      <EmptyStateCallout v-else :icon="PhBookOpen" :title="t('home.noBookletsTitle')" :body="t('home.noBookletsBody')" />
    </section>
    <TripSheet :open="sheetOpen" mode="add" @close="sheetOpen = false" />
    <TripQuickInfo :trip="peeked" @close="peekId = null" />
  </main>
  <main
    v-else
    class="safe-top flex min-h-dvh flex-col items-stretch gap-10 px-6 pb-32 min-[360px]:px-8"
  >
    <header class="flex min-h-16 flex-wrap items-center justify-between gap-x-2 gap-y-2">
      <!-- The name always shows in full; when the text size leaves no room for it beside the buttons, the buttons drop to their own line. -->
      <div class="@container flex min-w-fit flex-1 items-center gap-2">
        <AppLogo :size="32" class="hidden shrink-0 @min-[250px]:block" />
        <h1 class="whitespace-nowrap font-display text-[1.65rem] leading-none text-ink">{{ t('common.app.name') }}</h1>
      </div>
      <div class="ml-auto flex shrink-0 items-center gap-2">
        <button type="button" data-testid="add-trip" :aria-label="t('home.addTrip')" class="press flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-on-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" @click="sheetOpen = true">
          <PhPlus :size="24" aria-hidden="true" />
        </button>
        <RoundIconButton :label="t('home.settings')" @click="router.push({ name: 'settings' })">
          <ProfileAvatar v-if="photo" :avatar="settings.state.profile.avatar" :size="42" />
          <PhUserCircle v-else :size="42" weight="regular" class="text-ink" aria-hidden="true" />
        </RoundIconButton>
      </div>
    </header>

    <HappeningNow v-if="live" :trip="live" :now="now" @open="openTrip(live.id)" @peek="peekId = live.id" />
    <section v-if="!live || others.length" class="flex flex-col gap-3" aria-labelledby="trips-h-m">
      <div class="flex min-h-12 items-center justify-between gap-2">
        <h2 id="trips-h-m" class="text-xl text-ink">{{ tripsTitle }}</h2>
        <button
          v-if="others.length > 1" type="button" data-testid="sort-toggle"
          class="press flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-card-deep px-4 text-sm text-ink"
          :aria-label="byColor ? t('home.sort.labelColor') : t('home.sort.labelDate')" @click="toggleSort"
        >
          <PhPalette v-if="byColor" :size="20" aria-hidden="true" /><PhCalendarBlank v-else :size="20" aria-hidden="true" />
          {{ byColor ? t('home.sort.color') : t('home.sort.date') }}
        </button>
      </div>
      <EmptyStateCallout v-if="!trips.activeTrips.length" :icon="PhSuitcaseRolling" :title="t('home.emptyTitle')" :body="t('home.emptyBody')" />
      <TripWheel
        v-else
        :compact="!!live"
        :trips="others"
        :selected-id="trips.selected?.id ?? null"
        @select="trips.select"
        @open="openTrip"
        @peek="peekId = $event"
      />
    </section>

    <section class="flex flex-col gap-5" aria-labelledby="booklets-h-m">
      <div class="flex items-center gap-2"><h2 id="booklets-h-m" class="text-xl text-ink">{{ t('home.recentBooklets') }}</h2><BetaBadge /></div>
      <div
        v-if="trips.booklets.length" data-testid="booklets"
        :class="'thin-scroll -mx-6 flex snap-x gap-4 overflow-x-auto px-6 py-3 min-[360px]:-mx-8 min-[360px]:px-8'"
      >
        <BookletCard v-for="b in trips.booklets" :key="b.id" :trip="b" />
      </div>
      <EmptyStateCallout v-else :icon="PhBookOpen" :title="t('home.noBookletsTitle')" :body="t('home.noBookletsBody')" />
    </section>

    <TripSheet :open="sheetOpen" mode="add" @close="sheetOpen = false" />
    <TripQuickInfo :trip="peeked" @close="peekId = null" />
  </main>
  </div>
</template>
