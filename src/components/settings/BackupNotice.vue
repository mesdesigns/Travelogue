<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { PhCloudSlash, PhExport, PhUserPlus } from '@phosphor-icons/vue'

// Settings: shown while there is no account. Says plainly that nothing is backed up and offers the one thing that helps today.
const { t } = useI18n()
</script>

<template>
  <div class="flex flex-col gap-3 rounded-b-3xl bg-card p-4" data-testid="not-backed-up">
    <div class="flex items-center gap-3">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-card-deep text-ink" aria-hidden="true"><PhCloudSlash :size="22" /></span>
      <h2 class="min-w-0 flex-1 text-base text-ink">{{ t('settings.profile.notBackedUpTitle') }}</h2>
    </div>
    <p class="text-sm leading-relaxed text-stamp">{{ t('settings.profile.notBackedUpBody') }}</p>
    <RouterLink
      to="/settings/account"
      class="press flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ink text-base text-bg outline-offset-2"
      data-testid="create-account"
    >
      <PhUserPlus :size="20" aria-hidden="true" />{{ t('settings.profile.createAccount') }}
    </RouterLink>
    <RouterLink
      to="/settings/privacy"
      class="press flex min-h-12 items-center justify-center gap-2 rounded-xl bg-card-deep text-base text-ink outline-offset-2"
    >
      <PhExport :size="20" aria-hidden="true" />{{ t('settings.profile.notBackedUpAction') }}
    </RouterLink>
  </div>
</template>
