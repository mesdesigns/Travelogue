<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhArrowsClockwise, PhDownloadSimple, PhSignOut, PhCloudSlash, PhCheckCircle, PhWarningCircle } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import HoldToConfirmButton from '@/components/ui/HoldToConfirmButton.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { backend } from '@/services/backend'
import { CLOUD_LIMIT_BYTES, type CloudSummary } from '@/services/supabase'
import { noteSyncError } from '@/services/sync'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { buildBackup, deliverBackup, formatBytes, prefsFromSynced, serializeBackup, backupFileName } from '@/utils/backup'
import { shortServer } from '@/utils/server'

// Everything the server keeps for this account, in one place: what is there, how much room it takes, and the
// actions that only make sense with a server (a copy as a file, deleting the cloud copy, signing out everywhere).
const { t, locale } = useI18n()
const settings = useSettingsStore()
const toast = useToastStore()
const router = useRouter()

const summary = ref<CloudSummary | null>(null)
const loading = ref(true)
const failed = ref(false)
const syncing = ref(false)
const preparing = ref(false)
const prepared = ref<{ json: string; trips: number } | null>(null)
const signOutAsk = ref(false)

async function load() {
  loading.value = true; failed.value = false
  try { summary.value = await backend.getCloudSummary() } catch (e) { failed.value = true; noteSyncError(e) } finally { loading.value = false }
}
onMounted(load)

const pct = computed(() => (summary.value ? Math.min(100, Math.max(summary.value.bytes > 0 ? 2 : 0, Math.round((summary.value.bytes / CLOUD_LIMIT_BYTES) * 100))) : 0))
const when = (ms: number | string | null | undefined) => (ms ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms)) : '')
const lastError = computed(() => settings.state.sync.lastError)
const errText = computed(() => (lastError.value ? t(`settings.cloud.err.${['unreachable', 'credentials', 'conflict'].includes(lastError.value.code) ? lastError.value.code : 'unknown'}`) : ''))

async function syncNow() {
  if (syncing.value) return
  syncing.value = true
  try {
    settings.state.sync.lastSyncedAt = await backend.syncNow(); settings.state.sync.lastError = undefined
    toast.show(t('settings.cloud.synced'))
    await load()
  } catch (e) { noteSyncError(e); toast.show(t('settings.sync.syncFailed'), { duration: 6000 }) } finally { syncing.value = false }
}

/** Two steps because iOS only lets a file be saved as the direct result of a tap: fetch first, then a second tap saves. */
async function prepare() {
  if (preparing.value) return
  preparing.value = true
  try {
    const snap = await backend.getCloudSnapshot()
    if (!snap) { toast.show(t('settings.cloud.empty')); return }
    prepared.value = { json: serializeBackup(buildBackup(snap.trips, prefsFromSynced(snap.settings), new Date(), snap.pool)), trips: snap.trips.length }
  } catch { toast.show(t('settings.cloud.downloadFailed'), { duration: 6000 }) } finally { preparing.value = false }
}
function save() {
  const p = prepared.value; if (!p) return
  Promise.resolve(deliverBackup(p.json, backupFileName())).then(
    (r) => { if (r !== 'cancelled') { toast.show(t(r === 'shared' ? 'settings.privacy.exportShared' : 'settings.privacy.exported')); prepared.value = null } },
    () => toast.show(t('settings.privacy.exportFailed')),
  )
}

async function deleteCopy() {
  try {
    await backend.deleteCloudData()
    settings.state.sync.auto = false
    settings.state.sync.lastSyncedAt = null
    toast.show(t('settings.cloud.deleted'), { duration: 7000 })
    prepared.value = null
    await load()
  } catch { toast.show(t('settings.cloud.deleteFailed'), { duration: 6000 }) }
}

async function signOutAll() {
  signOutAsk.value = false
  try {
    await backend.signOutEverywhere()
    settings.state.account = null
    settings.detachFromAccount()
    toast.show(t('settings.cloud.signedOutAll'))
    router.replace('/settings')
  } catch { toast.show(t('settings.cloud.signOutAllFailed'), { duration: 6000 }) }
}
</script>

<template>
  <SettingsPage :title="t('settings.cloud.title')" back-to="/settings">
    <p class="text-sm text-muted">{{ t('settings.cloud.intro') }}</p>

    <CalloutCard v-if="lastError" role="status">
      <span class="flex flex-col gap-2">
        <span>{{ errText }}</span>
        <span class="text-xs text-muted">{{ when(lastError.at) }}</span>
        <router-link v-if="lastError.code === 'credentials'" to="/onboarding" class="min-h-12 self-start py-3 text-base underline underline-offset-4">{{ t('settings.cloud.signInAgain') }}</router-link>
      </span>
    </CalloutCard>

    <SettingsSection :label="t('settings.cloud.account')">
      <SettingsRow tag="div" :caret="false" :value="settings.state.account?.name">{{ t('settings.cloud.signedInAs') }}</SettingsRow>
      <SettingsRow tag="div" :caret="false" :value="shortServer(settings.state.account?.server ?? '')">{{ t('settings.cloud.server') }}</SettingsRow>
      <SettingsRow tag="div" :caret="false" :value="settings.state.profile.displayName || t('settings.cloud.notSet')">{{ t('settings.cloud.displayName') }}</SettingsRow>
    </SettingsSection>

    <section class="flex w-full flex-col gap-3 rounded-3xl bg-card-deep p-4" :aria-busy="loading" aria-labelledby="cloud-copy-title">
      <div class="flex items-center justify-between gap-3">
        <h2 id="cloud-copy-title" class="text-sm font-medium text-ink">{{ t('settings.cloud.copy') }}</h2>
        <button type="button" class="flex min-h-12 items-center px-2 text-sm underline underline-offset-4" :disabled="loading" @click="load">{{ loading ? t('settings.cloud.refreshing') : t('settings.cloud.refresh') }}</button>
      </div>
      <p v-if="loading && !summary" class="text-sm text-muted" role="status">{{ t('settings.cloud.loading') }}</p>
      <p v-else-if="failed" class="flex items-start gap-2 text-sm text-ink" role="alert"><PhWarningCircle :size="20" class="mt-0.5 shrink-0" aria-hidden="true" />{{ t('settings.cloud.failed') }}</p>
      <template v-else-if="summary">
        <p v-if="!summary.hasData" class="text-sm text-muted">{{ t('settings.cloud.empty') }}</p>
        <template v-else>
          <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm" data-testid="cloud-counts">
            <div><dt class="text-xs text-muted">{{ t('settings.cloud.trips') }}</dt><dd class="font-medium text-ink">{{ summary.trips - summary.booklets }}</dd></div>
            <div><dt class="text-xs text-muted">{{ t('settings.cloud.booklets') }}</dt><dd class="font-medium text-ink">{{ summary.booklets }}</dd></div>
            <div><dt class="text-xs text-muted">{{ t('settings.cloud.pool') }}</dt><dd class="font-medium text-ink">{{ summary.poolIdeas }}</dd></div>
            <div><dt class="text-xs text-muted">{{ t('settings.cloud.settings') }}</dt><dd class="font-medium text-ink">{{ summary.settings }}</dd></div>
            <div><dt class="text-xs text-muted">{{ t('settings.cloud.shared') }}</dt><dd class="font-medium text-ink">{{ summary.sharedTrips }}</dd></div>
            <div><dt class="text-xs text-muted">{{ t('settings.cloud.updated') }}</dt><dd class="font-medium text-ink">{{ when(summary.updatedAt) || '–' }}</dd></div>
          </dl>
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-3 text-sm">
              <p id="cloud-size-title" class="font-medium text-ink">{{ t('settings.cloud.size') }}</p>
              <p class="font-normal text-muted">{{ t('settings.cloud.sizeOf', { used: formatBytes(summary.bytes), limit: formatBytes(CLOUD_LIMIT_BYTES) }) }}</p>
            </div>
            <div role="progressbar" aria-labelledby="cloud-size-title" :aria-valuenow="pct" aria-valuemin="0" aria-valuemax="100" :aria-valuetext="formatBytes(summary.bytes)" class="h-2 w-full overflow-hidden rounded-full bg-line">
              <div class="h-2 transition-[width] duration-500 ease-emphasized" :class="pct >= 90 ? 'bg-danger' : 'bg-accent'" :style="{ width: `${pct}%` }" />
            </div>
          </div>
        </template>
      </template>
      <p class="flex items-center gap-2 text-xs text-muted" data-testid="cloud-last-sync">
        <PhCheckCircle :size="16" aria-hidden="true" />
        {{ t('settings.cloud.lastSync') }}: {{ settings.state.sync.lastSyncedAt ? when(settings.state.sync.lastSyncedAt) : t('settings.cloud.never') }}
      </p>
      <ActionButton :busy="syncing" @click="syncNow">
        <template #icon><PhArrowsClockwise :size="24" /></template>
        {{ syncing ? t('settings.sync.syncing') : t('settings.cloud.syncNow') }}
      </ActionButton>
    </section>

    <SettingsSection :label="t('settings.cloud.manage')">
      <SettingsRow v-if="!prepared" :description="t('settings.cloud.downloadDesc')" @click="prepare">
        <template #icon><PhDownloadSimple :size="24" /></template>
        {{ preparing ? t('settings.cloud.loading') : t('settings.cloud.download') }}
      </SettingsRow>
      <SettingsRow v-else :description="t('settings.cloud.downloadReadyDesc', { trips: prepared.trips })" data-testid="cloud-save" @click="save">
        <template #icon><PhDownloadSimple :size="24" /></template>
        {{ t('settings.cloud.downloadReady') }}
      </SettingsRow>
      <SettingsRow tone="danger" :description="t('settings.cloud.signOutAllDesc')" @click="signOutAsk = true">
        <template #icon><PhSignOut :size="24" /></template>
        {{ t('settings.cloud.signOutAll') }}
      </SettingsRow>
    </SettingsSection>

    <div class="flex flex-col gap-2">
      <HoldToConfirmButton tone="danger" :label="t('settings.cloud.deleteCopy')" :hint="t('settings.cloud.deleteCopyDesc')" :confirm-title="t('settings.cloud.deleteTitle')" :confirm-body="t('settings.cloud.deleteBody')" :confirm-label="t('settings.cloud.deleteAction')" @confirm="deleteCopy">
        <template #icon><PhCloudSlash :size="24" /></template>
      </HoldToConfirmButton>
    </div>

    <SettingsSection :label="t('settings.cloud.whatSyncs')" :note="t('settings.cloud.whatSyncsBody')" />
    <SettingsSection :label="t('settings.cloud.stays')" :note="t('settings.cloud.staysBody')" />

    <ConfirmDialog :open="signOutAsk" :title="t('settings.cloud.signOutAllTitle')" :body="t('settings.cloud.signOutAllBody')" :confirm-label="t('settings.cloud.signOutAllAction')" @confirm="signOutAll" @cancel="signOutAsk = false" />
  </SettingsPage>
</template>
