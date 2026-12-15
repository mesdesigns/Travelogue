<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatBytes } from '@/utils/backup'
// Figma: storage-card — "Stored on this device", value, usage bar and caption.
const props = defineProps<{ used: number; quota: number | null }>()
const { t } = useI18n()
// Without a known quota (localStorage fallback) show usage against the typical 5 MB localStorage budget.
const fraction = computed(() => Math.min(1, props.used / (props.quota ?? 5 * 1024 * 1024)))
const pct = computed(() => (props.used > 0 ? Math.max(2, Math.round(fraction.value * 100)) : 0))
</script>

<template>
  <div class="flex w-full flex-col gap-3 rounded-3xl bg-card-deep p-4">
    <div class="flex items-center justify-between gap-3 text-sm">
      <p id="storage-title" class="font-medium text-ink">{{ t('settings.privacy.stored') }}</p>
      <p class="font-normal text-muted">{{ formatBytes(used) }}</p>
    </div>
    <div role="progressbar" aria-labelledby="storage-title" :aria-valuenow="pct" aria-valuemin="0" aria-valuemax="100" :aria-valuetext="formatBytes(used)" class="h-2 w-full overflow-hidden rounded-full bg-line">
      <div class="h-2 bg-accent" :style="{ width: `${pct}%` }" />
    </div>
    <p class="text-xs font-medium text-muted">{{ t('settings.privacy.storedNote') }}</p>
  </div>
</template>
