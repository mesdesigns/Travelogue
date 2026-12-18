<script setup lang="ts">
import { useI18n } from 'vue-i18n'
// Marks a feature that is still being shaped (booklets). Small outlined pill, readable as "Beta" by screen readers.
const { t } = useI18n()
</script>

<template>
  <span class="inline-flex h-[22px] shrink-0 items-center rounded-full border border-ink px-2 text-[0.6875rem] font-semibold uppercase leading-none tracking-wide text-ink" data-testid="beta-badge" :title="t('common.betaHint')">{{ t('common.beta') }}</span>
</template>
