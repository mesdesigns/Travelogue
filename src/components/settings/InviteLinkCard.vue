<script setup lang="ts">
import { PhLinkSimple, PhShareNetwork } from '@phosphor-icons/vue'
import { useI18n } from 'vue-i18n'
import ActionButton from '@/components/ui/ActionButton.vue'
// Figma: invite-link-card — header, explanation and a "Copy link" action. The link itself is shown (selectable)
// once it exists, so it can still be copied by hand when the clipboard is unavailable.
defineProps<{ link: string | null; busy?: boolean; canShare?: boolean }>()
defineEmits<{ copy: []; share: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex w-full flex-col gap-3 rounded-3xl bg-card-deep p-4">
    <div class="flex items-center gap-3">
      <PhLinkSimple :size="20" class="shrink-0" aria-hidden="true" />
      <h2 class="text-base font-medium text-ink">{{ t('settings.partner.inviteTitle') }}</h2>
    </div>
    <p class="text-xs font-medium text-muted">{{ t('settings.partner.inviteDesc') }}</p>
    <input
      v-if="link" type="text" readonly :value="link" :aria-label="t('settings.partner.linkLabel')"
      class="h-12 w-full rounded-[10px] bg-bg px-2.5 text-sm text-stamp" @focus="($event.target as HTMLInputElement).select()"
    />
    <ActionButton :busy="busy" @click="$emit('copy')">
      <template #icon><PhLinkSimple :size="24" /></template>
      {{ link ? t('settings.partner.copyLink') : t('settings.partner.createLink') }}
    </ActionButton>
    <ActionButton v-if="link && canShare" @click="$emit('share')">
      <template #icon><PhShareNetwork :size="24" /></template>
      {{ t('settings.partner.shareLink') }}
    </ActionButton>
  </div>
</template>
