<script setup lang="ts">
import { useRouter } from 'vue-router'
import BackButton from '@/components/ui/BackButton.vue'
// Figma: settings-page-header (back button + Yeseva One title) on the settings page layout (32px sides, 24px rhythm).
const props = defineProps<{ title: string; backTo: string }>()
const router = useRouter()
/** Go back in history when we came from inside the app (keeps the swipe/back flow natural), else to the parent screen. */
function back() {
  if (window.history.state?.back) router.back()
  else router.push(props.backTo)
}
</script>

<template>
  <main class="safe-top flex min-h-dvh flex-col gap-6 bg-bg px-8 pb-28">
    <header class="flex items-center">
      <BackButton @click="back" />
      <h1 class="min-w-0 flex-1 font-display text-[clamp(28px,9vw,36px)] leading-tight text-black">{{ title }}</h1>
    </header>
    <slot />
  </main>
</template>
