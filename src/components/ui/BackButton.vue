<script setup lang="ts">
import { PhCaretLeft } from '@phosphor-icons/vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
</script>

<template>
  <button type="button" :aria-label="t('common.back')" class="press nudge-icon flex h-12 w-12 min-[360px]:w-14 shrink-0 items-center justify-center rounded-lg">
    <PhCaretLeft :size="24" class="nudge nudge-back" aria-hidden="true" />
  </button>
</template>
