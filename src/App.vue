<script setup lang="ts">
import { watchEffect } from 'vue'
import { useSettingsStore, TEXT_SCALE } from '@/stores/settings'
import ToastHost from '@/components/ui/ToastHost.vue'
import { useKeyboardInset } from '@/composables/useKeyboardInset'

const settings = useSettingsStore()
useKeyboardInset()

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
