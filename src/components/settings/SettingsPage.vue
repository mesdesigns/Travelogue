<script setup lang="ts">
import { useRouter } from 'vue-router'
import BackButton from '@/components/ui/BackButton.vue'
import DesktopTopBar from '@/components/ui/DesktopTopBar.vue'
import { useInShell } from '@/composables/useShell'
// Figma: settings-page-header (back button + Yeseva One title) on the settings page layout (32px sides, 40px between groups).
// Desktop (in the shell): a top bar with the title, the settings menu is the column beside it, content is 640px wide.
const props = defineProps<{ title: string; backTo: string }>()
const router = useRouter()
const inShell = useInShell()
/** Go back in history when we came from inside the app (keeps the swipe/back flow natural), else to the parent screen. */
function back() {
  if (window.history.state?.back) router.back()
  else router.push(props.backTo)
}
</script>

<template>
  <div v-if="inShell" class="flex min-h-dvh flex-col">
    <DesktopTopBar :title="title">
      <!-- the menu column already leads to every top-level page; only screens one level deeper need a way back -->
      <template v-if="backTo !== '/settings'" #start><BackButton class="-ml-3 mr-1" @click="back" /></template>
    </DesktopTopBar>
    <div class="flex flex-1 flex-col" style="padding-left: var(--shell-inset, 0px)"><main class="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-10 px-8 pb-16 pt-10"><slot /></main></div>
  </div>
  <main v-else class="safe-top flex min-h-dvh flex-col gap-10 bg-bg px-8 pb-28">
    <header class="flex items-center">
      <BackButton @click="back" />
      <h1 class="min-w-0 flex-1 [overflow-wrap:anywhere] font-display text-[clamp(1.75rem,9vw,2.25rem)] leading-tight text-ink">{{ title }}</h1>
    </header>
    <slot />
  </main>
</template>
