<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhFlask, PhFileDashed, PhArrowUUpLeft, PhArrowCounterClockwise, PhEyeSlash } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import { useToastStore } from '@/stores/toast'
import { devMode, enterSandbox, isSandbox, leaveSandbox, resetSandbox, sandboxKind } from '@/utils/mode'

// Developer options (hidden; unlocked in About). A test sandbox for trying new features without touching real data. See utils/mode.ts.
const { t } = useI18n()
const toast = useToastStore()
const router = useRouter()
const run = (fn: () => boolean) => { if (!fn()) toast.show(t('settings.developer.failed')) }
function hide() {
  devMode.value = false
  toast.show(t('settings.developer.hidden'))
  router.replace('/settings')
}
</script>

<template>
  <SettingsPage :title="t('settings.developer.title')" back-to="/settings">
    <SettingsSection :label="t('settings.developer.sandboxTitle')" :note="t('settings.developer.sandboxNote')">
      <div class="flex flex-col gap-3 pt-1">
        <template v-if="!isSandbox">
          <ActionButton data-testid="enter-sandbox" @click="run(() => enterSandbox('sample'))">
            <template #icon><PhFlask :size="24" /></template>
            {{ t('settings.developer.enterSample') }}
          </ActionButton>
          <p class="px-3 text-xs font-medium text-muted">{{ t('settings.developer.enterSampleHint') }}</p>
          <ActionButton data-testid="enter-sandbox-empty" @click="run(() => enterSandbox('empty'))">
            <template #icon><PhFileDashed :size="24" /></template>
            {{ t('settings.developer.enterEmpty') }}
          </ActionButton>
          <p class="px-3 text-xs font-medium text-muted">{{ t('settings.developer.enterEmptyHint') }}</p>
        </template>
        <template v-else>
          <ActionButton data-testid="leave-sandbox" @click="run(leaveSandbox)">
            <template #icon><PhArrowUUpLeft :size="24" /></template>
            {{ t('settings.developer.leave') }}
          </ActionButton>
          <p class="px-3 text-xs font-medium text-muted">{{ t('settings.developer.leaveHint') }}</p>
          <ActionButton data-testid="reset-sandbox" @click="run(resetSandbox)">
            <template #icon><PhArrowCounterClockwise :size="24" /></template>
            {{ t(sandboxKind === 'empty' ? 'settings.developer.resetEmpty' : 'settings.developer.resetSample') }}
          </ActionButton>
          <p class="px-3 text-xs font-medium text-muted">{{ t(sandboxKind === 'empty' ? 'settings.developer.resetEmptyHint' : 'settings.developer.resetSampleHint') }}</p>
        </template>
      </div>
    </SettingsSection>
    <SettingsSection v-if="!isSandbox" :label="t('settings.developer.hideTitle')" :note="t('settings.developer.hideNote')">
      <div class="pt-1">
        <ActionButton data-testid="dev-hide" @click="hide">
          <template #icon><PhEyeSlash :size="24" /></template>
          {{ t('settings.developer.hide') }}
        </ActionButton>
      </div>
    </SettingsSection>
  </SettingsPage>
</template>
