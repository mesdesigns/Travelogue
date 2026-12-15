<script setup lang="ts">
import { PhPlugs, PhPlugsConnected, PhArrowsClockwise, PhDownloadSimple } from '@phosphor-icons/vue'
import { useI18n } from 'vue-i18n'
import ActionButton from '@/components/ui/ActionButton.vue'
// Figma: sync-status-card (State=Connected|Offline).
defineProps<{ state: 'connected' | 'offline'; subtitle: string; busy?: boolean }>()
defineEmits<{ sync: []; backup: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex w-full flex-col gap-3 rounded-3xl bg-card-deep p-4">
    <div class="flex items-center gap-3" role="status">
      <component :is="state === 'connected' ? PhPlugsConnected : PhPlugs" :size="20" class="shrink-0" aria-hidden="true" />
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <p class="text-sm font-medium text-ink">{{ state === 'connected' ? t('settings.sync.connected') : t('settings.sync.offline') }}</p>
        <p class="text-xs font-medium text-muted">{{ subtitle }}</p>
      </div>
    </div>
    <div class="flex flex-wrap gap-3">
      <div class="min-w-[150px] flex-1">
        <ActionButton :busy="busy" @click="$emit('sync')">
          <template #icon><PhArrowsClockwise :size="24" /></template>
          {{ busy ? t('settings.sync.syncing') : state === 'connected' ? t('settings.sync.syncNow') : t('settings.sync.reconnect') }}
        </ActionButton>
      </div>
      <div class="min-w-[150px] flex-1">
        <ActionButton @click="$emit('backup')">
          <template #icon><PhDownloadSimple :size="24" /></template>
          {{ t('settings.sync.backUp') }}
        </ActionButton>
      </div>
    </div>
  </div>
</template>
