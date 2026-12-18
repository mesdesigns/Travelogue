<script setup lang="ts">
// Figma: splash-travelogue / splash-welcome. Umbrella logo above a display title on the dark stamp colour.
import { useI18n } from 'vue-i18n'
import AppLogo from '@/components/ui/AppLogo.vue'
defineProps<{ title: string }>()
const { t } = useI18n()
</script>

<template>
  <main class="flex min-h-dvh flex-col items-center justify-center gap-6 bg-dark px-8 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center">
    <AppLogo :size="128" />
    <div class="flex flex-col items-center gap-[17px]">
      <h1 class="font-display text-[clamp(2.5rem,12vw,3.125rem)] font-normal leading-[normal] text-on-dark">{{ title }}</h1>
      <!-- Figma keeps an invisible subtitle here; it only reserves the space so the title sits at the same height. -->
      <p aria-hidden="true" class="invisible text-[1.375rem] leading-[normal]">{{ t('onboarding.register') }}</p>
    </div>
  </main>
</template>
