<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhArrowsClockwise, PhPlugsConnected, PhDownloadSimple, PhArrowCounterClockwise } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import SyncStatusCard from '@/components/settings/SyncStatusCard.vue'
import CloudCopy from '@/components/settings/CloudCopy.vue'
import BackupImport from '@/components/settings/BackupImport.vue'
import { useBackup } from '@/components/settings/useBackup'
import { cloud } from '@/services/config'
import { backend } from '@/services/backend'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'

const { t } = useI18n()
const settings = useSettingsStore()
const toast = useToastStore()
const { exportData } = useBackup()
const cloudCopy = ref<InstanceType<typeof CloudCopy> | null>(null)
const importer = ref<InstanceType<typeof BackupImport> | null>(null)

// Connected until a sync attempt fails (or the device reports it is offline); a successful sync reconnects.
const connected = ref(!!settings.state.account && navigator.onLine !== false)
const busy = ref(false)
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval>
onMounted(() => { tick = setInterval(() => { now.value = Date.now() }, 30_000) })
onBeforeUnmount(() => clearInterval(tick))

function ago(ts: number): string {
  const min = Math.floor((now.value - ts) / 60_000)
  if (min < 1) return t('settings.sync.justNow')
  if (min < 60) return new Intl.RelativeTimeFormat('en', { numeric: 'always' }).format(-min, 'minute')
  if (min < 1440) return new Intl.RelativeTimeFormat('en', { numeric: 'always' }).format(-Math.floor(min / 60), 'hour')
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
const subtitle = computed(() => {
  if (!connected.value) return t('settings.sync.offlineDesc')
  const ts = settings.state.sync.lastSyncedAt
  return ts ? t('settings.sync.lastSynced', { when: ago(ts) }) : t('settings.sync.neverSynced')
})

async function syncNow() {
  if (busy.value) return
  busy.value = true
  try {
    settings.state.sync.lastSyncedAt = await backend.syncNow()
    now.value = Date.now()
    connected.value = true
    settings.state.sync.lastError = undefined
    toast.show(t('settings.sync.synced'))
    cloudCopy.value?.load()
  } catch {
    connected.value = false
    toast.show(t('settings.sync.syncFailed'), { duration: 6000 })
  } finally { busy.value = false }
}
</script>

<template>
  <SettingsPage :title="t('settings.sync.title')" back-to="/settings">
    <SyncStatusCard :state="connected ? 'connected' : 'offline'" :subtitle="subtitle" :busy="busy" @sync="syncNow" @backup="exportData" />
    <SettingsSection :label="t('settings.sync.sync')">
      <SettingsToggleRow v-model="settings.state.sync.auto" :label="t('settings.sync.auto')" :description="t('settings.sync.autoDesc')">
        <template #icon><PhArrowsClockwise :size="24" /></template>
      </SettingsToggleRow>
      <SettingsToggleRow v-model="settings.state.sync.wifiOnly" :label="t('settings.sync.wifiOnly')" :description="t('settings.sync.wifiOnlyDesc')">
        <template #icon><PhPlugsConnected :size="24" /></template>
      </SettingsToggleRow>
    </SettingsSection>
    <SettingsSection :label="t('settings.sync.backup')" :note="t('settings.sync.backupNote')">
      <SettingsToggleRow v-model="settings.state.sync.autoBackup" :label="t('settings.sync.autoBackup')" :description="t('settings.sync.autoBackupDesc')">
        <template #icon><PhDownloadSimple :size="24" /></template>
      </SettingsToggleRow>
      <SettingsRow @click="importer?.pick()">
        <template #icon><PhArrowCounterClockwise :size="24" /></template>
        {{ t('settings.sync.restore') }}
      </SettingsRow>
    </SettingsSection>
    <CloudCopy v-if="cloud.enabled" ref="cloudCopy" />
    <BackupImport ref="importer" />
  </SettingsPage>
</template>
