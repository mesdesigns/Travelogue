<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhExport, PhUserMinus } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import TypeToConfirm from '@/components/settings/TypeToConfirm.vue'
import HoldToConfirmButton from '@/components/ui/HoldToConfirmButton.vue'
import { useBackup } from '@/components/settings/useBackup'
import { backend } from '@/services/backend'
import { BACKUP_KEY } from '@/utils/backup'
import { useSettingsStore } from '@/stores/settings'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { usePhotosStore } from '@/stores/photos'

// Figma: delete-confirm. Deletes the account on the server first; only when that succeeds are local data removed.
const { t } = useI18n()
const router = useRouter()
const settings = useSettingsStore()
const trips = useTripsStore()
const toast = useToastStore()
const photos = usePhotosStore()
const { exportData } = useBackup()
const typed = ref(false)
const busy = ref(false)

async function deleteAccount() {
  if (busy.value || !typed.value) return
  busy.value = true
  try {
    await backend.deleteAccount()
  } catch {
    busy.value = false
    toast.show(t('settings.delete.failed'), { duration: 6000 })
    return
  }
  trips.wipeAll()
  await photos.clear()
  settings.reset()
  try { localStorage.removeItem(BACKUP_KEY) } catch { /* ignore */ }
  router.replace('/splash')
}
</script>

<template>
  <SettingsPage :title="t('settings.delete.title')" back-to="/settings/privacy">
    <CalloutCard>{{ t('settings.delete.callout') }}</CalloutCard>
    <div class="flex flex-col gap-3">
      <ActionButton @click="exportData()">
        <template #icon><PhExport :size="24" /></template>
        {{ t('settings.delete.exportFirst') }}
      </ActionButton>
      <TypeToConfirm v-model:matched="typed" :word="t('settings.delete.word')" />
      <HoldToConfirmButton tone="danger" :label="t('settings.delete.hold')" :hint="t('settings.holdHint')" :disabled="busy || !typed" :confirm-title="t('settings.delete.confirmTitle')" :confirm-body="t('settings.delete.confirmBody')" :confirm-label="t('settings.delete.confirmAction')" @confirm="deleteAccount">
        <template #icon><PhUserMinus :size="24" /></template>
      </HoldToConfirmButton>
    </div>
  </SettingsPage>
</template>
