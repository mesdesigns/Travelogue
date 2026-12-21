import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { registerSW } from 'virtual:pwa-register'
import App from './App.vue'
import { router } from './router'
import { i18n } from './i18n'
import { cloud } from './services/config'
import { startAutoSync } from './services/sync'
import { startReminders } from './services/reminders'
import { installRipple } from './utils/ripple'
import './style.css'

const pinia = createPinia()
createApp(App).use(pinia).use(router).use(i18n).mount('#app')
if (cloud.enabled) startAutoSync()
installRipple()
startReminders()
registerSW({ immediate: true })
