<script setup lang="ts">
import AppLogo from '@/components/ui/AppLogo.vue'
import { getPendingInvite } from '@/utils/pendingInvite'
// Figma: onboarding-start / onboarding-connecting / onboarding-error / onboarding-wrong-credentials.
// One route, small state machine:
//   start -> connecting -> (success) welcome
//                       -> start + error under the server field   (backend unreachable / offline)
//                       -> start + error under the password field (wrong credentials)
// While connecting we push a history entry (?connecting=1) so the browser Back button cancels the attempt.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhArrowsClockwise, PhStamp } from '@phosphor-icons/vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import TextField from '@/components/ui/TextField.vue'
import TextLinkGoBack from '@/components/ui/TextLinkGoBack.vue'
import { backend, BackendError, mockControl } from '@/services/backend'
import { useSettingsStore } from '@/stores/settings'
import { cloud } from '@/services/config'
import stampShape from '@/assets/onboarding/stamp-full.svg'
import { validateForm, FIELD_ORDER, type FieldKey } from './onboardingForm'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const settings = useSettingsStore()

// With cloud sync built in, the server is fixed: the field is hidden and the sign-in name is an email address.
const values = reactive({ server: cloud.enabled ? cloud.url : '', name: '', password: '' })
/** i18n key under onboarding.errors per field; '' = invalid without its own message. */
const errorKeys = reactive<Partial<Record<FieldKey, string>>>({})
const formError = ref('')
const summary = ref('')
const connecting = ref(false)
const formEl = useTemplateRef<HTMLFormElement>('formEl')

let attempt = 0 // bumps on every submit and cancel; stale connect() results are ignored
let pushedEntry = false
let finished = false

// Test/dev hooks for the mock backend: #/onboarding?mock=offline&latency=50 (remove with the mock).
function applyMockQuery() {
  const { mock, latency } = route.query
  if (mock === 'offline' || mock === 'wrong-credentials' || mock === 'ok') mockControl.mode = mock
  const ms = Number(latency)
  if (typeof latency === 'string' && Number.isFinite(ms) && ms >= 0 && ms <= 10000) mockControl.latency = ms
}

const hasError = computed(() => Object.keys(errorKeys).length > 0 || !!formError.value)
const subtitle = computed(() => connecting.value ? t('onboarding.connecting') : t('onboarding.register'))
const subtitleVisible = computed(() => connecting.value || !hasError.value)
const errorText = (k: FieldKey) => {
  const key = errorKeys[k]
  if (!key) return undefined
  if (cloud.enabled && key === 'nameRequired') return t('onboarding.errors.emailRequired')
  if (cloud.enabled && key === 'credentials') return t('onboarding.errors.credentialsCloud')
  return t(`onboarding.errors.${key}`)
}

// Stamp (Figma "stamp"): rests as a lip at the top, covers the screen while connecting, lifts away on errors.
const stampTransform = computed(() =>
  connecting.value ? 'translateY(-24px)' : hasError.value ? 'translateY(-100%)' : 'translateY(calc(-100% + 64px))')

function clearErrors() {
  for (const k of FIELD_ORDER) delete errorKeys[k]
  formError.value = ''
  summary.value = ''
}
// Typing clears that field's error (user edits only: programmatic changes do not fire `input`).
function onInput(e: Event) {
  const name = (e.target as HTMLInputElement).name
  if (name === 'server') delete errorKeys.server
  else if (name === 'username' || name === 'password') { delete errorKeys.name; delete errorKeys.password }
  formError.value = ''
}

async function focusFirstInvalid() {
  await nextTick()
  formEl.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}

function reportErrors() {
  const n = FIELD_ORDER.filter((k) => errorKeys[k] !== undefined).length + (formError.value ? 1 : 0)
  summary.value = n ? t('onboarding.summary', { count: n }, n) : ''
  focusFirstInvalid()
}

function cancelLocal() {
  attempt++
  connecting.value = false
  pushedEntry = false
  nextTick(() => formEl.value?.querySelector<HTMLElement>('input')?.focus())
}

/** No backend: keep everything on this device. No account is stored; sync and partner features stay off. */
async function useWithoutAccount() {
  if (connecting.value) return
  attempt++
  settings.state.account = null
  settings.state.onboarded = true
  finished = true
  await router.replace({ name: 'home' })
}

/** Go back link while connecting: cancel the attempt and return to the form. */
function cancelByLink() {
  if (!connecting.value) return
  attempt++
  connecting.value = false
  if (pushedEntry) { pushedEntry = false; router.back() }
  nextTick(() => formEl.value?.querySelector<HTMLElement>('input')?.focus())
}

async function submit() {
  if (connecting.value) return // double submit (Enter while pending, double tap)
  clearErrors()
  const { errors, clean } = validateForm(values)
  if (!clean) {
    for (const k of FIELD_ORDER) if (errors[k]) errorKeys[k] = errors[k]
    reportErrors()
    return
  }
  values.server = clean.server // show the normalized address
  values.name = clean.name
  if (!navigator.onLine) { if (cloud.enabled) formError.value = t('onboarding.errors.offline'); else errorKeys.server = 'offline'; reportErrors(); return }

  const mine = ++attempt
  connecting.value = true
  pushedEntry = true
  router.push({ query: { ...route.query, connecting: '1' } })
  // The submit button is disabled now: park focus on the cancel link so keyboard users keep their place.
  nextTick(() => formEl.value?.querySelector<HTMLElement>('button[type="button"]')?.focus())
  try {
    const result = await backend.connect({ server: clean.server, name: clean.name, password: clean.password })
    if (mine !== attempt) return
    // Persist only the account name and server, never the password.
    settings.state.account = { name: result.name || clean.name, server: clean.server }
    settings.state.onboarded = true
    values.password = ''
    finished = true
    const pending = getPendingInvite()
    await router.replace(pending ? { name: 'join', params: { code: pending } } : { name: 'welcome' })
  } catch (err) {
    if (mine !== attempt) return
    connecting.value = false
    if (pushedEntry) { pushedEntry = false; router.back() }
    if (err instanceof BackendError && err.code === 'unreachable' && cloud.enabled) formError.value = t('onboarding.errors.unreachable')
    else if (err instanceof BackendError && err.code === 'unreachable') errorKeys.server = 'unreachable'
    else if (err instanceof BackendError && err.code === 'credentials') {
      values.password = '' // never keep a rejected password around
      errorKeys.name = ''
      errorKeys.password = 'credentials'
    }
    else if (err instanceof BackendError && err.code === 'confirm-email') formError.value = t('onboarding.errors.confirmEmail')
    else formError.value = t('onboarding.errors.unknown')
    reportErrors()
  }
}

// Browser Back (or Forward) while on this screen keeps the state and the history entry in step.
watch(() => route.query.connecting, (now) => {
  if (finished) return
  if (!now && connecting.value) cancelLocal()
  else if (now && !connecting.value) router.replace({ query: { ...route.query, connecting: undefined } })
})

onMounted(() => {
  applyMockQuery()
  if (route.query.connecting) router.replace({ query: { ...route.query, connecting: undefined } }) // reload while connecting
})
onBeforeUnmount(() => { attempt++ })
</script>

<template>
  <main class="onboarding relative isolate min-h-dvh overflow-hidden bg-dark text-on-dark">
    <!-- Figma "stamp": decorative -->
    <div class="pointer-events-none absolute inset-0 -z-10 mx-auto w-full max-w-[520px]" aria-hidden="true">
      <img :src="stampShape" alt="" width="402" height="996"
        class="absolute inset-x-0 top-0 h-[calc(100%+24px)] w-full transition-transform duration-[250ms] ease-in-out"
        :style="{ transform: stampTransform }" />
    </div>

    <form
      ref="formEl"
      novalidate
      :aria-busy="connecting || undefined"
      class="mx-auto flex min-h-dvh w-full max-w-[402px] flex-col items-center justify-between gap-8 px-8 pt-[max(clamp(48px,11dvh,96px),calc(env(safe-area-inset-top)+16px))] pb-[calc(max(32px,env(safe-area-inset-bottom))+var(--keyboard-inset,0px))]"
      @submit.prevent="submit"
      @input="onInput"
    >
      <header class="flex flex-col items-center gap-3 text-center">
        <AppLogo :size="72" />
        <h1 class="font-display text-4xl font-normal leading-[normal]">{{ t('onboarding.title') }}</h1>
        <p role="status" class="text-base font-normal" :class="{ invisible: !subtitleVisible }">{{ subtitleVisible ? subtitle : '' }}</p>
      </header>

      <!-- Error summary: announced once on a failed attempt; the same messages sit under their fields -->
      <p v-if="summary" role="alert" class="sr-only">{{ summary }}</p>

      <div class="flex min-h-[271px] w-full max-w-[306px] flex-col justify-center gap-5 p-[10px]">
        <TextField v-if="!cloud.enabled" v-model="values.server" tone="dark" hide-label required
          :label="t('onboarding.fields.server')" :placeholder="t('onboarding.fields.server')"
          name="server" type="text" inputmode="url" autocomplete="url" autocapitalize="none" :spellcheck="false" enterkeyhint="next"
          :disabled="connecting" :invalid="errorKeys.server !== undefined" :error="errorText('server')" />
        <TextField v-model="values.name" tone="dark" hide-label required
          :label="t(cloud.enabled ? 'onboarding.fields.email' : 'onboarding.fields.name')" :placeholder="t(cloud.enabled ? 'onboarding.fields.email' : 'onboarding.fields.name')"
          name="username" :type="cloud.enabled ? 'email' : 'text'" :inputmode="cloud.enabled ? 'email' : undefined" autocomplete="username" autocapitalize="none" :spellcheck="false" enterkeyhint="next"
          :disabled="connecting" :invalid="errorKeys.name !== undefined" :error="errorText('name')" />
        <TextField v-model="values.password" tone="dark" hide-label required
          :label="t('onboarding.fields.password')" :placeholder="t('onboarding.fields.password')"
          name="password" type="password" autocomplete="current-password" enterkeyhint="go"
          :disabled="connecting" :invalid="errorKeys.password !== undefined" :error="errorText('password')" />
        <p v-if="formError" role="alert" class="text-xs text-[#ff9d94]">{{ formError }}</p>
      </div>

      <!-- Color is set on wrappers because the global `button { color: inherit }` (unlayered) beats utilities on the button itself. -->
      <div class="w-full max-w-[338px] text-ink">
        <ActionButton type="submit" :busy="connecting" class="disabled:opacity-100!">
          <template #icon>
            <PhArrowsClockwise v-if="connecting" :size="24" class="animate-spin" />
            <PhStamp v-else :size="24" />
          </template>
          {{ connecting ? t('onboarding.connectingButton') : t('onboarding.signIn') }}
        </ActionButton>
      </div>
      <!-- While connecting this is "Go back" (cancels the attempt, as in Figma). Otherwise a quiet local-only way in. -->
      <div class="flex min-h-[60px] w-full max-w-[338px] flex-col items-center gap-2 text-on-dark">
        <TextLinkGoBack v-if="connecting" class="text-[#c4bab0]" @click="cancelByLink">{{ t('onboarding.goBack') }}</TextLinkGoBack>
        <template v-else>
          <button type="button" data-testid="use-without-account" class="press flex min-h-12 w-full items-center justify-center rounded-xl border border-[#c4bab0] px-4 text-base" @click="useWithoutAccount">
            {{ t('onboarding.withoutAccount') }}
          </button>
          <p class="text-center text-xs text-[#c4bab0]">{{ t('onboarding.guestNote') }}</p>
        </template>
      </div>
    </form>
  </main>
</template>

<style scoped>
/* The default dark focus outline is invisible on the dark stamp background. */
.onboarding :focus-visible { outline-color: #f2efe9; }
/* useKeyboardInset scrolls the focused field to the center of the layout viewport; this margin moves that
   center up to the middle of the part not covered by the on-screen keyboard. */
.onboarding :deep(input) { scroll-margin-bottom: var(--keyboard-inset, 0px); }
</style>
