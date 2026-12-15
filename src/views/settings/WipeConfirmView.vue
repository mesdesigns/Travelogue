<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhExport, PhTrash } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import HoldToConfirmButton from '@/components/ui/HoldToConfirmButton.vue'
import { useBackup } from '@/components/settings/useBackup'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import type { Trip } from '@/types'

// Figma: wipe-confirm. Holding the button wipes everything and returns to privacy-data with an undo toast.
const { t } = useI18n()
const router = useRouter()
const trips = useTripsStore()
const toast = useToastStore()
const { exportData } = useBackup()

function wipe() {
  const snapshot = JSON.parse(JSON.stringify(trips.trips)) as Trip[]
  const selected = trips.selectedId
  trips.wipeAll()
  toast.show(t('settings.privacy.wiped'), { undo: () => { trips.replaceAll(snapshot); if (selected) trips.select(selected) }, duration: 8000 })
  router.replace('/settings/privacy')
}
</script>

<template>
  <SettingsPage :title="t('settings.wipe.title')" back-to="/settings/privacy">
    <CalloutCard>{{ t('settings.wipe.callout') }}</CalloutCard>
    <div class="flex flex-col gap-3">
      <ActionButton @click="exportData()">
        <template #icon><PhExport :size="24" /></template>
        {{ t('settings.wipe.exportFirst') }}
      </ActionButton>
      <HoldToConfirmButton tone="danger" :label="t('settings.wipe.hold')" :hint="t('settings.holdHint')" @confirm="wipe">
        <template #icon><PhTrash :size="24" /></template>
      </HoldToConfirmButton>
    </div>
  </SettingsPage>
</template>
