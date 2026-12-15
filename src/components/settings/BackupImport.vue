<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionButton from '@/components/ui/ActionButton.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import { useToastStore } from '@/stores/toast'
import { useBackup } from './useBackup'
// File picker + confirmation for importing a backup. The picker accepts any file (other apps rename files);
// the content is validated before anything is touched, and the user confirms the replacement.
const { t } = useI18n()
const toast = useToastStore()
const { inspect, applyImport } = useBackup()
const input = ref<HTMLInputElement | null>(null)
const pending = ref<{ text: string; count: number } | null>(null)
const emit = defineEmits<{ imported: [] }>()

defineExpose({ pick: () => input.value?.click() })

async function onFile(e: Event) {
  const el = e.target as HTMLInputElement
  const file = el.files?.[0]
  el.value = '' // allow choosing the same file again
  if (!file) return
  const res = await inspect(file)
  if (!res.ok) { toast.show(res.message, { duration: 7000 }); return }
  pending.value = { text: res.text, count: res.data.trips.length }
}
function confirm() {
  if (!pending.value) return
  const res = applyImport(pending.value.text)
  pending.value = null
  if (!res.ok) { toast.show(res.message, { duration: 7000 }); return }
  toast.show(t('settings.privacy.imported', { count: res.count }, res.count))
  emit('imported')
}
</script>

<template>
  <input ref="input" type="file" class="hidden" tabindex="-1" aria-hidden="true" data-testid="import-input" @change="onFile" />
  <BottomSheet :open="!!pending" :title="t('settings.privacy.importDialog')" @close="pending = null">
    <div class="flex flex-col gap-3">
      <h2 class="font-display text-xl text-black">{{ t('settings.privacy.importDialog') }}</h2>
      <p class="text-base text-ink">{{ t('settings.privacy.importConfirm', { count: pending?.count ?? 0 }, pending?.count ?? 0) }}</p>
      <p class="text-sm text-muted">{{ t('settings.privacy.importSafety') }}</p>
      <ActionButton @click="confirm">{{ t('settings.privacy.importAction') }}</ActionButton>
      <ActionButton @click="pending = null">{{ t('common.cancel') }}</ActionButton>
    </div>
  </BottomSheet>
</template>
