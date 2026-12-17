<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhExport, PhDownloadSimple, PhFiles, PhTrash, PhSignOut, PhUserMinus } from '@phosphor-icons/vue'
import { useRouter } from 'vue-router'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import StorageCard from '@/components/settings/StorageCard.vue'
import BackupImport from '@/components/settings/BackupImport.vue'
import { useBackup } from '@/components/settings/useBackup'
import { storageUsage } from '@/utils/backup'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { backend } from '@/services/backend'

// Figma: privacy-data (and privacy-data-wiped: the same screen with 0 MB and the "All trips wiped" undo toast).
const { t } = useI18n()
const trips = useTripsStore()
const settings = useSettingsStore()
const toast = useToastStore()
const router = useRouter()
const signingOut = ref(false)

/** Signing out only ends the session: trips stay on this device and the account keeps its synced copy. */
async function signOut() {
  if (signingOut.value) return
  signingOut.value = true
  try { await backend.signOut() } finally { signingOut.value = false }
  settings.state.account = null
  settings.state.sync.lastSyncedAt = null
  toast.show(t('settings.privacy.signedOut'))
  router.replace('/settings')
}
const { exportData } = useBackup()
const importer = ref<InstanceType<typeof BackupImport> | null>(null)
const used = ref(0)
const quota = ref<number | null>(null)
let timer: ReturnType<typeof setTimeout>

async function refresh() { const u = await storageUsage(); used.value = u.used; quota.value = u.quota }
// Data is written a moment after the stores change, so re-measure shortly after any change.
watch(() => trips.trips, () => { clearTimeout(timer); timer = setTimeout(refresh, 400) }, { deep: true })
onMounted(refresh)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <SettingsPage :title="t('settings.privacy.title')" back-to="/settings">
    <StorageCard :used="used" :quota="quota" />
    <SettingsSection :label="t('settings.privacy.yourData')">
      <SettingsRow @click="exportData()">
        <template #icon><PhExport :size="24" /></template>
        {{ t('settings.privacy.export') }}
      </SettingsRow>
      <SettingsRow to="/settings/privacy/files">
        <template #icon><PhFiles :size="24" /></template>
        {{ t('settings.files.open') }}
      </SettingsRow>
      <SettingsRow @click="importer?.pick()">
        <template #icon><PhDownloadSimple :size="24" /></template>
        {{ t('settings.privacy.import') }}
      </SettingsRow>
    </SettingsSection>
    <SettingsSection v-if="settings.state.account" :label="t('settings.privacy.account')" :note="t('settings.privacy.signOutNote')">
      <SettingsRow @click="signOut">
        <template #icon><PhSignOut :size="24" /></template>
        {{ t('settings.privacy.signOut') }}
      </SettingsRow>
      <SettingsRow to="/settings/privacy/delete" tone="danger">
        <template #icon><PhUserMinus :size="24" /></template>
        {{ t('settings.privacy.deleteAccount') }}
      </SettingsRow>
    </SettingsSection>
    <SettingsSection :label="t('settings.privacy.remove')" :note="t('settings.privacy.removeNote')">
      <SettingsRow to="/settings/privacy/wipe" tone="danger">
        <template #icon><PhTrash :size="24" /></template>
        {{ t('settings.privacy.wipe') }}
      </SettingsRow>
    </SettingsSection>
    <BackupImport ref="importer" @imported="refresh" />
  </SettingsPage>
</template>
