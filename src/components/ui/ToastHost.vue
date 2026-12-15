<script setup lang="ts">
import { useToastStore } from '@/stores/toast'
import { useI18n } from 'vue-i18n'
const toast = useToastStore()
const { t } = useI18n()
</script>

<template>
  <!-- Teleported to body, above dialogs (z-[100]) so messages are never hidden behind a sheet. -->
  <Teleport to="body">
    <div class="pointer-events-none fixed inset-x-0 z-[100] flex justify-center px-4" style="bottom: max(16px, env(safe-area-inset-bottom)); bottom: calc(max(16px, env(safe-area-inset-bottom)) + var(--keyboard-inset, 0px))">
      <Transition enter-active-class="transition duration-200" enter-from-class="translate-y-3 opacity-0" leave-active-class="transition duration-150" leave-to-class="opacity-0">
        <div v-if="toast.current" :key="toast.current.id" role="status" aria-live="polite"
          class="pointer-events-auto flex w-full max-w-[338px] items-center justify-between gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-bg shadow-lg">
          <span>{{ toast.current.message }}</span>
          <button v-if="toast.current.undo" type="button" class="min-h-12 shrink-0 px-2 font-extrabold underline" @click="toast.runUndo()">{{ t('common.undo') }}</button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
