<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhWarning } from '@phosphor-icons/vue'
import { useBackup } from '@/components/settings/useBackup'

// Shown while the last save did not work, so a change that only lives in memory is never taken for saved.
// Above dialogs and sheets (the failing change is often made inside one). Export reads from memory, so it still works.
const { t } = useI18n()
const { exportData } = useBackup()
// Small: it stays in sight without covering the back button, which is needed to go and free up space.
const small = ref(false)
</script>

<template>
  <Teleport to="body">
    <div data-no-print class="pointer-events-none fixed inset-x-0 z-[110] flex justify-center px-3" style="top: calc(env(safe-area-inset-top) + 8px)">
      <div role="alert" class="pointer-events-auto flex justify-center" :class="small ? '' : 'w-full max-w-[440px]'">
        <button v-if="small" type="button" class="press flex min-h-11 items-center gap-2 rounded-full border border-danger bg-bg px-4 text-sm font-medium text-ink shadow-lg" @click="small = false">
          <PhWarning :size="18" weight="fill" class="text-danger" aria-hidden="true" />{{ t('common.storageFull.pill') }}
        </button>
        <div v-else class="flex w-full flex-col gap-2 rounded-2xl border border-danger bg-bg p-4 text-ink shadow-2xl">
          <p class="flex gap-2 text-sm">
            <PhWarning :size="20" weight="fill" class="shrink-0 text-danger" aria-hidden="true" />
            <span><strong>{{ t('common.storageFull.title') }}</strong> {{ t('common.storageFull.body') }}</span>
          </p>
          <div class="flex flex-wrap justify-end gap-2">
            <button type="button" class="press min-h-11 rounded-full px-4 text-sm font-medium text-ink underline underline-offset-4" @click="small = true">{{ t('common.storageFull.hide') }}</button>
            <button type="button" class="press min-h-11 rounded-full bg-ink px-5 text-sm font-medium text-on-accent" @click="exportData">{{ t('common.storageFull.export') }}</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
