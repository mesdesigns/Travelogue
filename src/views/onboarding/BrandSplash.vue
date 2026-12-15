<script setup lang="ts">
// Figma: splash-travelogue / splash-welcome. Stamp logo above a display title on the dark stamp colour.
import { useI18n } from 'vue-i18n'
import stampLogo from '@/assets/onboarding/stamp-logo.svg'
defineProps<{ title: string }>()
const { t } = useI18n()
</script>

<template>
  <main class="flex min-h-dvh flex-col items-center justify-center gap-6 bg-[#33302e] px-8 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center">
    <img :src="stampLogo" alt="" width="128" height="128" class="size-32 shrink-0" />
    <div class="flex flex-col items-center gap-[17px]">
      <h1 class="font-display text-[clamp(40px,12vw,50px)] font-normal leading-[normal] text-[#e4e0db]">{{ title }}</h1>
      <!-- Figma keeps an invisible subtitle here; it only reserves the space so the title sits at the same height. -->
      <p aria-hidden="true" class="invisible text-[22px] leading-[normal]">{{ t('onboarding.register') }}</p>
    </div>
  </main>
</template>
