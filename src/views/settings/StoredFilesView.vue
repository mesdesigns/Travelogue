<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import { formatBytes } from '@/utils/backup'
import { listStoredFiles, previewStored, type StoredFile } from '@/utils/storedFiles'

// Read-only: shows what this app keeps on the device, as readable text. Nothing here can be changed or sent anywhere.
const { t } = useI18n()
const files = ref<StoredFile[]>([])
const open = ref<string | null>(null)
const shown = ref<ReturnType<typeof previewStored> | null>(null)

onMounted(() => { files.value = listStoredFiles() })
function toggle(f: StoredFile) {
  if (open.value === f.key) { open.value = null; shown.value = null; return }
  open.value = f.key
  shown.value = previewStored(localStorage.getItem(f.key) ?? '', undefined, f.key)
}
const label = (f: StoredFile) => t(`settings.files.kind.${f.kind}`)
</script>

<template>
  <SettingsPage :title="t('settings.files.title')" back-to="/settings/privacy">
    <SettingsSection :note="t('settings.files.note')">
      <p v-if="!files.length" class="rounded-xl border border-dashed border-outline p-4 text-base text-ink" data-testid="files-empty">{{ t('settings.files.empty') }}</p>
      <ul v-else class="flex flex-col" data-testid="stored-files">
        <li v-for="f in files" :key="f.key" class="border-b border-accent">
          <button
            type="button" :aria-expanded="open === f.key" :aria-controls="`file-${f.key}`"
            class="flex min-h-[66px] w-full flex-col items-start justify-center gap-0.5 bg-bg px-3 py-2.5 text-left outline-offset-[-2px] active:bg-card-deep/60"
            @click="toggle(f)"
          >
            <span class="text-base text-ink">{{ label(f) }}<template v-if="f.count !== undefined"> · {{ t('settings.files.trips', { n: f.count }) }}</template></span>
            <span class="text-sm text-muted">{{ f.key }} · {{ formatBytes(f.bytes) }}</span>
          </button>
          <div v-if="open === f.key && shown" :id="`file-${f.key}`" class="px-3 pb-3">
            <pre tabindex="0" :aria-label="t('settings.files.contents', { name: label(f) })" class="max-h-[60vh] overflow-auto whitespace-pre-wrap break-all rounded-xl bg-card-deep p-3 text-xs text-ink" data-testid="file-contents">{{ shown.text }}</pre>
            <p v-if="shown.truncated" class="mt-2 text-xs text-muted">{{ t('settings.files.truncated', { shown: shown.text.length, total: shown.total }) }}</p>
          </div>
        </li>
      </ul>
    </SettingsSection>
  </SettingsPage>
</template>
