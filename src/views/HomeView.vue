<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhGear, PhPlus } from '@phosphor-icons/vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import RoundIconButton from '@/components/ui/RoundIconButton.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import TripWheel from '@/components/trip/TripWheel.vue'
import BookletCard from '@/components/trip/BookletCard.vue'
import TripSheet from '@/components/trip/TripSheet.vue'
import { useTripsStore } from '@/stores/trips'

const { t } = useI18n()
const router = useRouter()
const trips = useTripsStore()
const sheetOpen = ref(false)

const openTrip = (id: string) => router.push({ name: 'today', params: { id } })
</script>

<template>
  <main class="safe-top flex min-h-dvh flex-col items-stretch gap-6 px-6 pb-32 min-[360px]:px-8">
    <header class="flex flex-col gap-2">
      <div class="flex h-[42px] items-center justify-between gap-2">
        <h1 class="min-w-0 font-display text-4xl leading-none text-black">{{ t('common.app.name') }}</h1>
        <RoundIconButton :label="t('home.settings')" @click="router.push({ name: 'settings' })">
          <PhGear :size="42" weight="regular" class="text-ink" aria-hidden="true" />
        </RoundIconButton>
      </div>
      <h2 class="text-xl text-black">{{ t('home.yourTrips') }}</h2>
    </header>

    <section class="flex flex-col gap-2">
      <EmptyStateCallout v-if="!trips.activeTrips.length" dashed :title="t('home.emptyTitle')" :body="t('home.emptyBody')" />
      <TripWheel
        v-else
        :trips="trips.activeTrips"
        :selected-id="trips.selected?.id ?? null"
        @select="trips.select"
        @open="openTrip"
      />
      <ActionButton data-testid="add-trip" @click="sheetOpen = true">
        <template #icon><PhPlus :size="24" aria-hidden="true" /></template>
        {{ t('home.addTrip') }}
      </ActionButton>
    </section>

    <hr class="mx-2 h-px border-0 bg-line" />

    <section class="flex flex-col gap-4" aria-labelledby="booklets-h">
      <h2 id="booklets-h" class="text-xl text-black">{{ t('home.recentBooklets') }}</h2>
      <div v-if="trips.booklets.length" class="thin-scroll -mx-6 flex snap-x gap-2.5 overflow-x-auto px-6 py-3 min-[360px]:-mx-8 min-[360px]:px-8" data-testid="booklets">
        <BookletCard v-for="b in trips.booklets" :key="b.id" :trip="b" />
      </div>
      <EmptyStateCallout v-else :title="t('home.noBookletsTitle')" :body="t('home.noBookletsBody')" />
    </section>

    <TripSheet :open="sheetOpen" mode="add" @close="sheetOpen = false" />
  </main>
</template>
