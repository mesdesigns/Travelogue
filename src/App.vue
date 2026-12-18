<script setup lang="ts">
import { watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore, TEXT_SCALE } from '@/stores/settings'
import ToastHost from '@/components/ui/ToastHost.vue'
import { useKeyboardInset } from '@/composables/useKeyboardInset'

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

// Apply accessibility settings globally.
watchEffect(() => {
  const root = document.documentElement
  root.style.setProperty('--app-font-scale', TEXT_SCALE[settings.state.textSize])
  root.classList.toggle('reduce-motion', settings.state.reduceMotion)
})
</script>

<template>
  <!-- One centered "phone" column on every screen size: same behavior on mobile and desktop. -->
  <!-- Trip screens get a second pane on wide screens (see TripLayout), so their column may grow there. -->
  <div class="mx-auto min-h-dvh w-full max-w-[480px]" :class="route.matched[0]?.path === '/trip/:id' ? 'lg:max-w-[1440px]' : ''">
    <RouterView v-slot="{ Component, route }">
      <Transition name="page" mode="out-in">
        <!-- trip tabs share one layout instance: key by trip, not by tab, so switching tabs does not remount it -->
        <component :is="Component" :key="route.matched[0]?.path === '/trip/:id' ? `trip-${route.params.id}` : route.path" />
      </Transition>
    </RouterView>
  </div>
  <ToastHost />
</template>

<style>
.page-enter-active, .page-leave-active { transition: opacity 0.15s ease; }
.page-enter-from, .page-leave-to { opacity: 0; }
</style>
