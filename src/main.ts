import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { registerSW } from 'virtual:pwa-register'
import App from './App.vue'
import { router } from './router'
import { i18n } from './i18n'
import { cloud } from './services/config'
import { startAutoSync } from './services/sync'
import { startReminders } from './services/reminders'
import { usePhotosStore } from './stores/photos'
import { installRipple } from './utils/ripple'
import { isSandbox, sandboxKind } from './utils/mode'
import './style.css'

const pinia = createPinia()
// Test sandbox (Settings -> Developer options, unlocked in About): separate storage, filled with sample trips on first entry unless opened empty. Never touches the real data.
// Dev builds only: fill an empty dev profile with mock trips. Both run before the router's onboarding guard.
// An empty sandbox is left empty (also on the dev server), so onboarding and empty states can be tried.
if (isSandbox) { if (sandboxKind === 'sample') await import('./dev/mockData').then((m) => m.seedSandboxData(pinia)) }
else if (import.meta.env.DEV) await import('./dev/mockData').then((m) => m.seedMockData(pinia))
createApp(App).use(pinia).use(router).use(i18n).mount('#app')
void usePhotosStore(pinia).load()
if (cloud.enabled) startAutoSync()
installRipple()
startReminders()
registerSW({ immediate: true })
