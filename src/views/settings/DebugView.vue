<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { PhFlask, PhArrowUUpLeft, PhArrowCounterClockwise } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import { useToastStore } from '@/stores/toast'
import { enterDemo, isDemo, leaveDemo, resetDemo } from '@/utils/mode'

// Debug page: switch the app into the demo sandbox (separate storage, sample trips) and back. See utils/mode.ts.
const { t } = useI18n()
const toast = useToastStore()
const run = (fn: () => boolean) => { if (!fn()) toast.show(t('settings.debug.failed')) }
</script>

<template>
  <SettingsPage :title="t('settings.debug.title')" back-to="/settings">
    <SettingsSection :label="t('settings.debug.demoTitle')" :note="t('settings.debug.demoNote')">
      <div class="flex flex-col gap-3 pt-1">
        <template v-if="!isDemo">
          <ActionButton data-testid="enter-demo" @click="run(enterDemo)">
            <template #icon><PhFlask :size="24" /></template>
            {{ t('settings.debug.enter') }}
          </ActionButton>
          <p class="px-3 text-xs font-medium text-muted">{{ t('settings.debug.enterHint') }}</p>
        </template>
        <template v-else>
          <ActionButton data-testid="leave-demo" @click="run(leaveDemo)">
            <template #icon><PhArrowUUpLeft :size="24" /></template>
            {{ t('settings.debug.leave') }}
          </ActionButton>
          <p class="px-3 text-xs font-medium text-muted">{{ t('settings.debug.leaveHint') }}</p>
          <ActionButton data-testid="reset-demo" @click="run(resetDemo)">
            <template #icon><PhArrowCounterClockwise :size="24" /></template>
            {{ t('settings.debug.reset') }}
          </ActionButton>
          <p class="px-3 text-xs font-medium text-muted">{{ t('settings.debug.resetHint') }}</p>
        </template>
      </div>
    </SettingsSection>
  </SettingsPage>
</template>
