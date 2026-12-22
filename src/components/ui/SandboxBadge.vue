<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { PhFlask } from '@phosphor-icons/vue'
import { leaveSandbox } from '@/utils/mode'

// Shown on every screen while the test sandbox is on, so it is never mistaken for the real app, with a way back that is always one tap away.
const { t } = useI18n()
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 z-[90] flex justify-center" style="top: calc(env(safe-area-inset-top) + 4px)" role="region" :aria-label="t('settings.developer.bannerLabel')" data-testid="sandbox-badge">
    <div class="pointer-events-auto flex items-center rounded-full border border-accent bg-card-deep pl-3 text-sm font-medium text-ink shadow-sm">
      <PhFlask :size="18" aria-hidden="true" class="mr-1.5" />
      <span>{{ t('settings.developer.banner') }}</span>
      <button type="button" class="press ml-1 flex min-h-11 items-center rounded-full px-4 underline underline-offset-4" data-testid="sandbox-exit" @click="leaveSandbox()">{{ t('settings.developer.bannerLeave') }}</button>
    </div>
  </div>
</template>
