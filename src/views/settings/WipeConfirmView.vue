<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhExport, PhTrash } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import TypeToConfirm from '@/components/settings/TypeToConfirm.vue'
import HoldToConfirmButton from '@/components/ui/HoldToConfirmButton.vue'
import { useBackup } from '@/components/settings/useBackup'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { usePhotosStore } from '@/stores/photos'
import type { PoolIdea, Trip } from '@/types'

// Figma: wipe-confirm. Holding the button wipes everything and returns to privacy-data with an undo toast.
const { t } = useI18n()
const router = useRouter()
const trips = useTripsStore()
const toast = useToastStore()
const photos = usePhotosStore()
void photos.load()
const { exportData } = useBackup()
const typed = ref(false)

function wipe() {
  if (!typed.value) return
  const snapshot = JSON.parse(JSON.stringify(trips.trips)) as Trip[]
  const poolSnapshot = JSON.parse(JSON.stringify(trips.pool)) as PoolIdea[]
  const selected = trips.selectedId
  trips.wipeAll()
  const ids = photos.live().map((p) => p.id)
  const forget = setTimeout(() => void photos.forget(ids), 8500) // once Undo is gone
  toast.show(t('settings.privacy.wiped'), { undo: () => { clearTimeout(forget); trips.replaceAll(snapshot, poolSnapshot); if (selected) trips.select(selected) }, duration: 8000 })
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
      <TypeToConfirm v-model:matched="typed" :word="t('settings.wipe.word')" />
      <HoldToConfirmButton tone="danger" :label="t('settings.wipe.hold')" :hint="t('settings.holdHint')" :disabled="!typed" :confirm-title="t('settings.wipe.confirmTitle')" :confirm-body="t('settings.wipe.confirmBody')" :confirm-label="t('settings.wipe.confirmAction')" @confirm="wipe">
        <template #icon><PhTrash :size="24" /></template>
      </HoldToConfirmButton>
    </div>
  </SettingsPage>
</template>
