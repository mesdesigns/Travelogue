<script setup lang="ts">
// Shared shell for the three trip tabs (Today / Planner / Stamps). The header and bottom nav live HERE, so they
// stay mounted while only the tab content swaps: nothing jumps, and the nav indicator can slide.
import { computed, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ScreenHeader from '@/components/ui/ScreenHeader.vue'
import DesktopTopBar from '@/components/ui/DesktopTopBar.vue'
import BottomNavbar from '@/components/trip/BottomNavbar.vue'
import { useTripsStore } from '@/stores/trips'
import { useKeyboardOpen } from '@/composables/useKeyboardOpen'
import { dockHiddenByOverlay } from '@/composables/useDockHidden'
import { provideTripNav } from '@/composables/useTripNav'
import { haptic } from '@/utils/haptics'
import { useInShell } from '@/composables/useShell'

const props = defineProps<{ id: string }>()
const inShell = useInShell()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useTripsStore()
const keyboardOpen = useKeyboardOpen()
// The dock steps aside while the keyboard is up and while any drawer, sheet or drag is open.
const dockHidden = computed(() => keyboardOpen.value || dockHiddenByOverlay.value)
const action = provideTripNav()

const trip = computed(() => store.byId(props.id))
watchEffect(() => { if (!trip.value) router.replace('/') })

type Tab = 'today' | 'planner' | 'stamps'
const tab = computed<Tab>(() => (route.name === 'planner' || route.name === 'stamps' ? route.name : 'today'))
const title = computed(() => t(`${tab.value}.title`))
const badge = computed(() => trip.value?.destination ?? '')
// Swipe sideways to move between the three tabs (touch only; ignores fields, scrollers and anything marked data-no-swipe)
const ORDER: Tab[] = ['today', 'planner', 'stamps']
let sx = 0, sy = 0, st = 0, tracking = false
function swipeStart(e: PointerEvent) {
  tracking = e.pointerType === 'touch' && !(e.target as HTMLElement).closest('input,textarea,select,[data-no-swipe],[role=slider],dialog,[role=dialog]')
  sx = e.clientX; sy = e.clientY; st = e.timeStamp
}
function swipeEnd(e: PointerEvent) {
  if (!tracking) return
  tracking = false
  const dx = e.clientX - sx, dy = e.clientY - sy
  if (Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 1.8 || e.timeStamp - st > 700) return
  const next = ORDER[ORDER.indexOf(tab.value) + (dx < 0 ? 1 : -1)]
  if (next) { haptic('tick'); router.replace({ name: next, params: { id: props.id } }) }
}
const TABS: Tab[] = ORDER
// The three tabs are peers (switching replaces the history entry), so Back always leaves the trip, from any of them.
const goBack = () => router.push('/')
</script>

<template>
  <div v-if="trip" class="flex min-h-dvh flex-col" :class="inShell ? '' : 'px-8 pt-16'">
    <!-- Desktop (Figma): the title and the three tabs sit in the top bar, there is no dock. -->
    <DesktopTopBar v-if="inShell" :title="trip.destination">
      <nav :aria-label="t('nav.label')" class="relative grid grid-cols-3 gap-1 rounded-xl bg-card-deep/60 p-1" data-testid="top-tabs">
        <span class="tab-indicator pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-1.5rem)/3)] rounded-lg bg-card shadow-sm" :style="{ transform: `translateX(calc(${ORDER.indexOf(tab)} * (100% + 0.25rem)))` }" aria-hidden="true" data-testid="tab-indicator" />
        <RouterLink
          v-for="k in TABS" :key="k" :to="{ name: k, params: { id: trip.id } }" :aria-current="tab === k ? 'page' : undefined"
          class="press relative flex min-h-9 min-w-24 items-center justify-center rounded-lg px-4 text-sm font-medium no-underline outline-offset-2 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ink"
          :class="tab === k ? 'text-ink' : 'text-muted hover:text-ink'"
        >{{ t(`nav.${k}`) }}</RouterLink>
      </nav>
    </DesktopTopBar>
    <ScreenHeader v-else :title="title" :badge="badge" :shared="!!trip.shared" @back="goBack" />

    <div class="flex flex-1 flex-col" :class="inShell ? 'mx-auto w-full max-w-[1280px] px-10' : ''" style="touch-action: pan-y" @pointerdown="swipeStart" @pointerup="swipeEnd" @pointercancel="tracking = false">
    <RouterView v-slot="{ Component }">
      <!-- Content-only swap: instant leave, short fade in. min-h on the shell means the page never collapses in between. -->
      <Transition name="tab" mode="out-in">
        <component :is="Component" :key="tab" class="flex-1" />
      </Transition>
    </RouterView>
    </div>

    <div v-if="!inShell" class="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] bg-gradient-to-t from-bg from-60% to-transparent px-8 pt-6 transition-transform duration-[260ms] ease-emphasized"
      :class="dockHidden ? 'translate-y-[200%]' : ''" :inert="dockHidden || undefined" :aria-hidden="dockHidden || undefined" data-testid="dock" style="padding-bottom: max(28px, env(safe-area-inset-bottom))">
      <div class="pointer-events-auto">
        <BottomNavbar :trip-id="trip.id" :active="tab" :color-index="trip.colorIndex" :color="trip.color" @action="action?.()" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-leave-active { transition: none; }
.tab-enter-active { transition: opacity 0.2s var(--ease-emphasized-decelerate); }
.tab-enter-from { opacity: 0; }
</style>
