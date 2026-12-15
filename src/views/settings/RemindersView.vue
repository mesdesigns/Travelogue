<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhBellRinging, PhStamp, PhHourglassMedium, PhMoonStars, PhUsers, PhCheckCircle } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import { useSettingsStore } from '@/stores/settings'

const { t } = useI18n()
const settings = useSettingsStore()
const r = computed(() => settings.state.reminders)
</script>

<template>
  <SettingsPage :title="t('settings.reminders.title')" back-to="/settings">
    <SettingsSection :label="t('settings.reminders.notifications')" :note="r.enabled ? undefined : t('settings.reminders.masterOffNote')">
      <SettingsToggleRow v-model="r.enabled" :label="t('settings.reminders.master')" :description="t('settings.reminders.masterDesc')">
        <template #icon><PhBellRinging :size="24" /></template>
      </SettingsToggleRow>
    </SettingsSection>

    <template v-if="r.enabled">
      <SettingsSection :label="t('settings.reminders.about')">
        <SettingsToggleRow v-model="r.dailyStamp" :label="t('settings.reminders.dailyStamp')" :description="t('settings.reminders.dailyStampDesc')">
          <template #icon><PhStamp :size="24" /></template>
        </SettingsToggleRow>
        <SettingsToggleRow v-model="r.tripCountdown" :label="t('settings.reminders.tripCountdown')" :description="t('settings.reminders.tripCountdownDesc')">
          <template #icon><PhHourglassMedium :size="24" /></template>
        </SettingsToggleRow>
        <SettingsToggleRow v-model="r.endOfDay" :label="t('settings.reminders.endOfDay')" :description="t('settings.reminders.endOfDayDesc')">
          <template #icon><PhMoonStars :size="24" /></template>
        </SettingsToggleRow>
        <SettingsToggleRow v-model="r.partner" :label="t('settings.reminders.partner')" :description="t('settings.reminders.partnerDesc')">
          <template #icon><PhUsers :size="24" /></template>
        </SettingsToggleRow>
      </SettingsSection>

      <SettingsSection :label="t('settings.reminders.times')" :note="t('settings.reminders.timesNote')">
        <!-- Native time inputs: the platform's own picker and keyboard support. -->
        <label class="flex min-h-[66px] w-full cursor-pointer items-center gap-3 border-b border-accent bg-bg px-3 py-2.5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ink">
          <PhCheckCircle :size="24" class="shrink-0" aria-hidden="true" />
          <span class="min-w-0 flex-1 text-base font-medium text-ink">{{ t('settings.reminders.stampTime') }}</span>
          <input v-model="r.stampTime" type="time" required class="h-12 min-w-0 shrink-0 bg-transparent text-right text-sm font-normal text-muted outline-none" />
        </label>
        <label class="flex min-h-[66px] w-full cursor-pointer items-center gap-3 border-b border-accent bg-bg px-3 py-2.5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ink">
          <PhMoonStars :size="24" class="shrink-0" aria-hidden="true" />
          <span class="min-w-0 flex-1 text-base font-medium text-ink">{{ t('settings.reminders.endOfDayTime') }}</span>
          <input v-model="r.endOfDayTime" type="time" required class="h-12 min-w-0 shrink-0 bg-transparent text-right text-sm font-normal text-muted outline-none" />
        </label>
      </SettingsSection>
    </template>
  </SettingsPage>
</template>
