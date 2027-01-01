<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore, TEXT_SCALE } from '@/stores/settings'
import ToastHost from '@/components/ui/ToastHost.vue'
import SandboxBadge from '@/components/ui/SandboxBadge.vue'
import StorageFullBanner from '@/components/ui/StorageFullBanner.vue'
import { isSandbox } from '@/utils/mode'
import DesktopShell from '@/components/ui/DesktopShell.vue'
import { useKeyboardInset } from '@/composables/useKeyboardInset'
import { useLayout } from '@/composables/useLayout'
import { provideShell } from '@/composables/useShell'

const settings = useSettingsStore()
useKeyboardInset()
const trips = useTripsStore()
const route = useRoute()

// Browser/status bar color follows the screen: the dark intro screens would otherwise sit under a light bar (a visible band at the top).
const DARK_SCREENS = new Set(['splash', 'welcome', 'onboarding'])
watchEffect(() => {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  const token = DARK_SCREENS.has(String(route.name)) ? '--color-dark' : '--color-bg'
  const color = getComputedStyle(document.documentElement).getPropertyValue(token).trim()
  if (color) meta?.setAttribute('content', color)
})

// Layout: Auto follows the device, or the person's choice from Settings. CSS reads it from <html data-layout> (`mobile:`, `tablet:`, `desktop:` variants).
const { layout, isDesktop } = useLayout()
watchEffect(() => { document.documentElement.dataset.layout = layout.value })
if (isSandbox) document.documentElement.dataset.sandbox = ''
// Desktop: top bar + content around every screen except the intro/join ones, which stay a single focused column.
const inShell = computed(() => isDesktop.value && route.matched.length > 0 && !route.meta.public)
provideShell(inShell)
// Tablet: trip screens use two panes, so their column is wider than the single-column screens' (Home, Settings).
const tripScreen = computed(() => route.matched[0]?.path === '/trip/:id')
// Intro screens (splash, onboarding, welcome) paint the whole window dark and center their own content, so a wide window never shows a dark strip on a light page.
const darkScreen = computed(() => DARK_SCREENS.has(String(route.name)))
const columnClass = computed(() => darkScreen.value
  ? 'mx-auto min-h-dvh w-full'
  : ['mx-auto min-h-dvh w-full max-w-[480px] desktop:max-w-[480px]', tripScreen.value ? 'tablet:max-w-[1040px]' : 'tablet:max-w-[760px]'])

// Apply accessibility settings globally.
watchEffect(() => {
  const root = document.documentElement
  root.style.setProperty('--app-font-scale', TEXT_SCALE[settings.state.textSize])
  root.classList.toggle('reduce-motion', settings.state.reduceMotion)
})
</script>

<template>
  <!-- Desktop: top bar + content (see DesktopShell). Phone and tablet: one centered column, 480px / 760px wide. -->
  <component :is="inShell ? DesktopShell : 'div'" :class="inShell ? undefined : columnClass">
    <RouterView v-slot="{ Component, route }">
      <Transition name="page" mode="out-in">
        <!-- trip tabs share one layout instance: key by trip, not by tab, so switching tabs does not remount it -->
        <component :is="Component" :key="route.matched[0]?.path === '/trip/:id' ? `trip-${route.params.id}` : route.path" />
      </Transition>
    </RouterView>
  </component>
  <SandboxBadge v-if="isSandbox" />
  <ToastHost />
  <StorageFullBanner v-if="trips.saveFailed || settings.saveFailed" />
</template>

<style>
.page-enter-active, .page-leave-active { transition: opacity 0.15s ease; }
.page-enter-from, .page-leave-to { opacity: 0; }
</style>
