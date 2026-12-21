<script setup lang="ts">
import { computed } from 'vue'
import { PhCheckCircle, PhHourglassMedium, PhUsers } from '@phosphor-icons/vue'
import { useI18n } from 'vue-i18n'
import ProfileAvatar from './ProfileAvatar.vue'
// Figma: partner-card (State=Joined|Waiting). `none` is an extra state for "no partner and no invite yet".
const props = defineProps<{ state: 'joined' | 'waiting' | 'none'; name?: string; avatar?: string | null }>()
const { t } = useI18n()
const initial = computed(() => (props.name?.trim()[0] ?? '').toUpperCase())
</script>

<template>
  <div class="flex min-h-[72px] w-full items-center gap-4 rounded-3xl bg-card-deep p-4">
    <ProfileAvatar v-if="state === 'joined' && avatar" :avatar="{ image: avatar }" :name="name" :size="48" data-testid="partner-avatar" />
    <div v-else-if="state === 'joined'" class="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-base font-medium text-on-accent" aria-hidden="true">{{ initial || '?' }}</div>
    <div v-else class="flex size-10 shrink-0 items-center justify-center rounded-full bg-card" aria-hidden="true"><PhUsers :size="24" /></div>
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <p class="text-base font-medium text-ink">{{ state === 'joined' ? (name || t('settings.partner.title')) : state === 'waiting' ? t('settings.partner.waiting') : t('settings.partner.none') }}</p>
      <p class="flex items-center gap-1.5 text-xs font-medium text-muted">
        <PhCheckCircle v-if="state === 'joined'" :size="16" aria-hidden="true" />
        <PhHourglassMedium v-else-if="state === 'waiting'" :size="16" aria-hidden="true" />
        {{ state === 'joined' ? t('settings.partner.joined') : state === 'waiting' ? t('settings.partner.notJoined') : t('settings.partner.noneDesc') }}
      </p>
    </div>
  </div>
</template>
