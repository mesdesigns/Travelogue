<script setup lang="ts">
import { watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useTripsStore } from '@/stores/trips'
import { faviconHref } from '@/utils/brand'
import { useSettingsStore, TEXT_SCALE } from '@/stores/settings'
import ToastHost from '@/components/ui/ToastHost.vue'
import { useKeyboardInset } from '@/composables/useKeyboardInset'

const settings = useSettingsStore()
useKeyboardInset()
const trips = useTripsStore()
const route = useRoute()

// Browser/status bar colour follows the screen: the dark intro screens would otherwise sit under a light bar (a visible band at the top).
const DARK_SCREENS = new Set(['splash', 'welcome', 'onboarding'])
watchEffect(() => {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  const token = DARK_SCREENS.has(String(route.name)) ? '--color-dark' : '--color-bg'
  const colour = getComputedStyle(document.documentElement).getPropertyValue(token).trim()
  if (colour) meta?.setAttribute('content', colour)
})

// The tab icon wears the colour of the soonest trip.
watchEffect(() => {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"][data-brand]')
  if (!link) {
    link = document.createElement('link'); link.rel = 'icon'; link.type = 'image/svg+xml'; link.dataset.brand = ''
    document.head.appendChild(link)
  }
  link.href = faviconHref(trips.brandColor)
})

// Apply accessibility settings globally.
watchEffect(() => {
  const root = document.documentElement
  root.style.setProperty('--app-font-scale', TEXT_SCALE[settings.state.textSize])
  root.classList.toggle('reduce-motion', settings.state.reduceMotion)
})
</script>

<template>
  <!-- One centred "phone" column on every screen size: same behaviour on mobile and desktop. -->
  <div class="mx-auto min-h-dvh w-full max-w-[480px]">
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
