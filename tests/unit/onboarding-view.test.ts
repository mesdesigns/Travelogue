import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/en/index'

const { FakeBackendError, connect } = vi.hoisted(() => ({
  FakeBackendError: class extends Error {
    constructor(public code: 'unreachable' | 'credentials') { super(code) }
  },
  connect: vi.fn(),
}))
vi.mock('@/services/backend', () => ({
  backend: { connect: (...a: unknown[]) => connect(...a) },
  BackendError: FakeBackendError,
  mockControl: { mode: 'ok', latency: 0 },
}))

import OnboardingView from '@/views/onboarding/OnboardingView.vue'
import { useSettingsStore } from '@/stores/settings'

const Stub = { template: '<div />' }
async function setup() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/splash', name: 'splash', component: Stub },
      { path: '/welcome', name: 'welcome', component: Stub },
      { path: '/onboarding', name: 'onboarding', component: OnboardingView },
    ],
  })
  router.push('/onboarding')
  await router.isReady()
  const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
  const wrapper = mount(OnboardingView, { attachTo: document.body, global: { plugins: [pinia, router, i18n] } })
  return { wrapper, router, settings: useSettingsStore() }
}
const input = (w: ReturnType<typeof mount>, name: string) => w.get(`input[name="${name}"]`)
async function fill(w: ReturnType<typeof mount>, server: string, name: string, password: string) {
  await input(w, 'server').setValue(server)
  await input(w, 'username').setValue(name)
  await input(w, 'password').setValue(password)
}

beforeEach(() => {
  connect.mockReset()
  localStorage.clear()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  document.body.innerHTML = ''
})

describe('OnboardingView', () => {
  it('shows an error per empty field, focuses the first and does not call the backend', async () => {
    const { wrapper } = await setup()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(connect).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(en.onboarding.errors.serverRequired)
    expect(wrapper.text()).toContain(en.onboarding.errors.nameRequired)
    expect(wrapper.text()).toContain(en.onboarding.errors.passwordRequired)
    expect(wrapper.findAll('[role="alert"]').length).toBeGreaterThan(0)
    expect(document.activeElement).toBe(input(wrapper, 'server').element)
  })

  it('rejects a garbage server address', async () => {
    const { wrapper } = await setup()
    await fill(wrapper, 'not a url', 'anna', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(connect).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(en.onboarding.errors.serverInvalid)
  })

  it('connects with normalised, trimmed values, persists name + server only, and goes to welcome', async () => {
    connect.mockResolvedValue({ name: 'anna' })
    const { wrapper, router, settings } = await setup()
    await fill(wrapper, ' example.com ', ' anna ', 's3cret-pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(connect).toHaveBeenCalledWith({ server: 'https://example.com', name: 'anna', password: 's3cret-pw' })
    expect(settings.state.onboarded).toBe(true)
    expect(settings.state.account).toEqual({ name: 'anna', server: 'https://example.com' })
    expect(router.currentRoute.value.name).toBe('welcome')
    expect(JSON.stringify(localStorage)).not.toContain('s3cret-pw')
  })

  it('ignores a second submit while connecting and disables the fields', async () => {
    let resolve!: (v: { name: string }) => void
    connect.mockReturnValue(new Promise((r) => { resolve = r }))
    const { wrapper } = await setup()
    await fill(wrapper, 'example.com', 'anna', 'pw')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(connect).toHaveBeenCalledTimes(1)
    expect(input(wrapper, 'server').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain(en.onboarding.connectingButton)
    resolve({ name: 'anna' })
    await flushPromises()
  })

  it('shows the unreachable error under the server field and focuses it', async () => {
    connect.mockRejectedValue(new FakeBackendError('unreachable'))
    const { wrapper, settings } = await setup()
    await fill(wrapper, 'example.com', 'anna', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain(en.onboarding.errors.unreachable)
    expect(input(wrapper, 'server').attributes('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(input(wrapper, 'server').element)
    expect(settings.state.onboarded).toBe(false)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('shows wrong credentials under the password field and clears the password', async () => {
    connect.mockRejectedValue(new FakeBackendError('credentials'))
    const { wrapper, settings } = await setup()
    await fill(wrapper, 'example.com', 'anna', 'wrong')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain(en.onboarding.errors.credentials)
    expect((input(wrapper, 'password').element as HTMLInputElement).value).toBe('')
    expect(input(wrapper, 'username').attributes('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(input(wrapper, 'username').element)
    expect(settings.state.onboarded).toBe(false)
  })

  it('clears an error as soon as the field is edited', async () => {
    connect.mockRejectedValue(new FakeBackendError('unreachable'))
    const { wrapper } = await setup()
    await fill(wrapper, 'example.com', 'anna', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await input(wrapper, 'server').setValue('other.example.com')
    expect(wrapper.text()).not.toContain(en.onboarding.errors.unreachable)
  })

  it('does not try the backend while the device is offline', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    const { wrapper } = await setup()
    await fill(wrapper, 'example.com', 'anna', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(connect).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(en.onboarding.errors.offline)
  })

  it('cancelling while connecting ignores a late success', async () => {
    let resolve!: (v: { name: string }) => void
    connect.mockReturnValue(new Promise((r) => { resolve = r }))
    const { wrapper, router, settings } = await setup()
    await fill(wrapper, 'example.com', 'anna', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('button[type="button"]').trigger('click') // Go back
    await flushPromises()
    resolve({ name: 'anna' })
    await flushPromises()
    expect(settings.state.onboarded).toBe(false)
    expect(settings.state.account).toBeNull()
    expect(router.currentRoute.value.name).toBe('onboarding')
    expect(input(wrapper, 'server').attributes('disabled')).toBeUndefined()
    expect((input(wrapper, 'server').element as HTMLInputElement).value).toBe('https://example.com')
  })
})
