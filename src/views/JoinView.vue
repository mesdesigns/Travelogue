<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { PhHandshake } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import PartnerCard from '@/components/settings/PartnerCard.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import { backend, BackendError } from '@/services/backend'
import { cloud } from '@/services/config'
import { useSettingsStore } from '@/stores/settings'
import { CODE_RE, clearPendingInvite, setPendingInvite } from '@/utils/pendingInvite'

// Opened from a partner's invite link (#/join/<code>). Needs an account: without one the code is kept
// and the join finishes right after sign-in.
const { t } = useI18n()
const route = useRoute()
const settings = useSettingsStore()
const code = computed(() => String(route.params.code ?? ''))
type State = 'joining' | 'joined' | 'needs-account' | 'no-cloud' | 'invalid' | 'own' | 'linked' | 'failed'
const state = ref<State>('joining')
const partnerName = ref('')

async function join() {
  state.value = 'joining'
  try {
    partnerName.value = (await backend.acceptInvite(code.value)).name
    clearPendingInvite()
    settings.state.partner = { name: partnerName.value, avatar: (await backend.getPartner().catch(() => null))?.avatar ?? null } // their picture right away, not at the next sync
    state.value = 'joined'
  } catch (e) {
    if (e instanceof BackendError && e.code === 'invite-invalid') { clearPendingInvite(); state.value = 'invalid' }
    else if (e instanceof BackendError && e.code === 'own-invite') { clearPendingInvite(); state.value = 'own' }
    else if (e instanceof BackendError && e.code === 'already-linked') { clearPendingInvite(); state.value = 'linked' }
    else if (e instanceof BackendError && e.code === 'credentials') { setPendingInvite(code.value); state.value = 'needs-account' }
    else state.value = 'failed'
  }
}

onMounted(() => {
  if (!CODE_RE.test(code.value)) { state.value = 'invalid'; return }
  if (!cloud.enabled) { state.value = 'no-cloud'; return }
  if (!settings.state.account) { setPendingInvite(code.value); state.value = 'needs-account'; return }
  join()
})
</script>

<template>
  <SettingsPage :title="t('join.title')" back-to="/">
    <PartnerCard v-if="state === 'joined'" state="joined" :name="partnerName" />
    <p v-if="state === 'joining'" role="status" class="text-base text-ink">{{ t('join.joining') }}</p>
    <CalloutCard v-else role="alert">{{ t(`join.${state}`, { name: partnerName }) }}</CalloutCard>
    <ActionButton v-if="state === 'needs-account'" @click="$router.push(settings.state.onboarded ? '/settings/account' : '/onboarding')">
      <template #icon><PhHandshake :size="24" /></template>
      {{ t('join.signIn') }}
    </ActionButton>
    <ActionButton v-else-if="state === 'failed'" @click="join">{{ t('join.retry') }}</ActionButton>
    <ActionButton v-else-if="state !== 'joining'" @click="$router.replace('/')">{{ t('join.home') }}</ActionButton>
  </SettingsPage>
</template>
