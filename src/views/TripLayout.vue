<script setup lang="ts">
// Shared shell for the three trip tabs (Today / Planner / Stamps). The header and bottom nav live HERE, so they
// stay mounted while only the tab content swaps: nothing jumps, and the nav indicator can slide.
import { computed, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ScreenHeader from '@/components/ui/ScreenHeader.vue'
import BottomNavbar from '@/components/trip/BottomNavbar.vue'
import { useTripsStore } from '@/stores/trips'
import { useKeyboardOpen } from '@/composables/useKeyboardOpen'
import { provideTripNav } from '@/composables/useTripNav'

const props = defineProps<{ id: string }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useTripsStore()
const keyboardOpen = useKeyboardOpen()
const action = provideTripNav()

const trip = computed(() => store.byId(props.id))
watchEffect(() => { if (!trip.value) router.replace('/') })

type Tab = 'today' | 'planner' | 'stamps'
const tab = computed<Tab>(() => (route.name === 'planner' || route.name === 'stamps' ? route.name : 'today'))
const title = computed(() => t(`${tab.value}.title`))
const badge = computed(() => (trip.value ? t('today.badge', { destination: trip.value.destination, year: trip.value.start.slice(0, 4) }) : ''))
const goBack = () => (tab.value === 'stamps' ? router.push({ name: 'today', params: { id: props.id } }) : router.push('/'))
</script>

<template>
  <div v-if="trip" class="flex min-h-dvh flex-col px-8 pt-16">
    <ScreenHeader :title="title" :badge="badge" @back="goBack" />

    <RouterView v-slot="{ Component }">
      <!-- Content-only swap: instant leave, short fade in. min-h on the shell means the page never collapses in between. -->
      <Transition name="tab" mode="out-in">
        <component :is="Component" :key="tab" class="flex-1" />
      </Transition>
    </RouterView>

    <div class="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] bg-gradient-to-t from-bg from-60% to-transparent px-8 pt-6 transition-transform duration-150"
      :class="keyboardOpen ? 'translate-y-[200%]' : ''" :inert="keyboardOpen || undefined" style="padding-bottom: max(28px, env(safe-area-inset-bottom))">
      <div class="pointer-events-auto">
        <BottomNavbar :trip-id="trip.id" :active="tab" :color-index="trip.colorIndex" @action="action?.()" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-leave-active { transition: none; }
.tab-enter-active { transition: opacity 0.12s ease-out; }
.tab-enter-from { opacity: 0; }
</style>
