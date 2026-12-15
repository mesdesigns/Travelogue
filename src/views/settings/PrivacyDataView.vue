<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhExport, PhDownloadSimple, PhTrash, PhUserMinus } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import StorageCard from '@/components/settings/StorageCard.vue'
import BackupImport from '@/components/settings/BackupImport.vue'
import { useBackup } from '@/components/settings/useBackup'
import { storageUsage } from '@/utils/backup'
import { useTripsStore } from '@/stores/trips'

// Figma: privacy-data (and privacy-data-wiped: the same screen with 0 MB and the "All trips wiped" undo toast).
const { t } = useI18n()
const trips = useTripsStore()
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
      <SettingsRow @click="importer?.pick()">
        <template #icon><PhDownloadSimple :size="24" /></template>
        {{ t('settings.privacy.import') }}
      </SettingsRow>
    </SettingsSection>
    <SettingsSection :label="t('settings.privacy.remove')" :note="t('settings.privacy.removeNote')">
      <SettingsRow to="/settings/privacy/wipe" tone="danger">
        <template #icon><PhTrash :size="24" /></template>
        {{ t('settings.privacy.wipe') }}
      </SettingsRow>
      <SettingsRow to="/settings/privacy/delete" tone="danger">
        <template #icon><PhUserMinus :size="24" /></template>
        {{ t('settings.privacy.deleteAccount') }}
      </SettingsRow>
    </SettingsSection>
    <BackupImport ref="importer" @imported="refresh" />
  </SettingsPage>
</template>
