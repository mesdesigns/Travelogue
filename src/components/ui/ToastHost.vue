<script setup lang="ts">
import { useToastStore } from '@/stores/toast'
import ToastItem from './ToastItem.vue'

const toast = useToastStore()
/** A leaving toast is only a picture: it takes no taps and no focus. */
const retire = (el: Element) => { (el as HTMLElement).inert = true }
</script>

<template>
  <!-- Teleported to body, above dialogs (z-[100]) so messages are never hidden behind a sheet.
       All toasts share one grid cell, so the new one and the leaving one cross over in place instead of sitting side by side. -->
  <Teleport to="body">
    <div data-no-print class="pointer-events-none fixed inset-x-0 z-[100] grid grid-cols-1 items-end justify-items-center px-4" style="bottom: calc(max(16px, env(safe-area-inset-bottom)) + var(--keyboard-inset, 0px))">
      <Transition
        enter-active-class="transition duration-[520ms] ease-spring" enter-from-class="translate-y-6 scale-95 opacity-0"
        leave-active-class="transition duration-[240ms] ease-emphasized-accelerate" leave-to-class="translate-y-2 opacity-0"
        @before-leave="retire"
      >
        <ToastItem v-if="toast.current" :key="toast.current.id" :toast="toast.current" class="[grid-area:1/1]" />
      </Transition>
    </div>
  </Teleport>
</template>
