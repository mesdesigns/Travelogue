<script setup lang="ts">
// Guests (onboarded without an account) can register later: same backend call as the sign-in screen, which signs in
// when the address already has an account and creates one otherwise. Everything already on this device stays and is
// merged into the account's copy by the first sync (nothing is replaced or dropped).
import { computed, reactive, ref, useTemplateRef, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhUserPlus, PhArrowsClockwise } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import CalloutCard from '@/components/settings/CalloutCard.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import TextField from '@/components/ui/TextField.vue'
import { backend, BackendError } from '@/services/backend'
import { cloud } from '@/services/config'
import { useSettingsStore } from '@/stores/settings'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { getPendingInvite } from '@/utils/pendingInvite'
import { validateForm } from '@/views/onboarding/onboardingForm'

const { t } = useI18n()
const router = useRouter()
const settings = useSettingsStore()
const trips = useTripsStore()
const toast = useToastStore()

const values = reactive({ server: cloud.enabled ? cloud.url : '', name: '', password: '' })
const errors = reactive<{ server?: string; name?: string; password?: string; form?: string }>({})
const busy = ref(false)
const formEl = useTemplateRef<HTMLFormElement>('formEl')
const tripCount = computed(() => trips.trips.length)

function clear() { delete errors.server; delete errors.name; delete errors.password; delete errors.form }
async function focusFirstInvalid() { await nextTick(); formEl.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus() }

async function submit() {
  if (busy.value) return
  clear()
  const { errors: bad, clean } = validateForm(values)
  if (!clean) {
    if (bad.server) errors.server = t(`onboarding.errors.${bad.server}`)
    if (bad.name) errors.name = t(cloud.enabled ? 'onboarding.errors.emailRequired' : 'onboarding.errors.nameRequired')
    if (bad.password) errors.password = t('onboarding.errors.passwordRequired')
    focusFirstInvalid(); return
  }
  if (cloud.enabled && !/^\S+@\S+\.\S+$/.test(clean.name)) { errors.name = t('settings.account.emailInvalid'); focusFirstInvalid(); return }
  if (!navigator.onLine) { errors.form = t('onboarding.errors.offline'); return }
  busy.value = true
  try {
    const result = await backend.connect({ server: clean.server, name: clean.name, password: clean.password })
    settings.state.account = { name: result.name || clean.name, server: clean.server } // never the password
    values.password = ''
    toast.show(t('settings.account.done'))
    const pending = getPendingInvite()
    await router.replace(pending ? { name: 'join', params: { code: pending } } : { name: 'settings' })
  } catch (err) {
    values.password = ''
    if (err instanceof BackendError && err.code === 'credentials') errors.password = t(cloud.enabled ? 'onboarding.errors.credentialsCloud' : 'onboarding.errors.credentials')
    else if (err instanceof BackendError && err.code === 'confirm-email') errors.form = t('onboarding.errors.confirmEmail')
    else if (err instanceof BackendError && err.code === 'unreachable') errors.form = t(cloud.enabled ? 'onboarding.errors.unreachable' : 'onboarding.errors.offline')
    else errors.form = t('onboarding.errors.unknown')
    focusFirstInvalid()
  } finally { busy.value = false }
}
</script>

<template>
  <SettingsPage :title="t('settings.account.title')" back-to="/settings">
    <CalloutCard>{{ t('settings.account.intro', { count: tripCount }, tripCount) }}</CalloutCard>
    <form ref="formEl" novalidate class="flex flex-col gap-4" :aria-busy="busy || undefined" data-testid="create-account-form" @submit.prevent="submit" @input="clear">
      <TextField v-if="!cloud.enabled" v-model="values.server" hide-label required :label="t('onboarding.fields.server')" :placeholder="t('onboarding.fields.server')"
        name="server" type="text" inputmode="url" autocomplete="url" autocapitalize="none" :spellcheck="false" enterkeyhint="next"
        :disabled="busy" :invalid="!!errors.server" :error="errors.server" />
      <TextField v-model="values.name" hide-label required :label="t(cloud.enabled ? 'onboarding.fields.email' : 'onboarding.fields.name')" :placeholder="t(cloud.enabled ? 'onboarding.fields.email' : 'onboarding.fields.name')"
        name="username" :type="cloud.enabled ? 'email' : 'text'" :inputmode="cloud.enabled ? 'email' : undefined" autocomplete="username" autocapitalize="none" :spellcheck="false" enterkeyhint="next"
        :disabled="busy" :invalid="!!errors.name" :error="errors.name" />
      <TextField v-model="values.password" hide-label required :label="t('onboarding.fields.password')" :placeholder="t('onboarding.fields.password')"
        name="password" type="password" autocomplete="new-password" enterkeyhint="go"
        :disabled="busy" :invalid="!!errors.password" :error="errors.password" />
      <p v-if="errors.form" role="alert" class="text-sm text-danger">{{ errors.form }}</p>
      <ActionButton type="submit" :busy="busy">
        <template #icon><PhArrowsClockwise v-if="busy" :size="24" class="animate-spin" /><PhUserPlus v-else :size="24" /></template>
        {{ busy ? t('onboarding.connectingButton') : t('settings.account.submit') }}
      </ActionButton>
      <p class="text-sm text-muted">{{ t('settings.account.existing') }}</p>
    </form>
  </SettingsPage>
</template>
