import { readClock } from '@/composables/useClock'
import { liveTrip } from '@/utils/planner'
import { createRouter, createWebHashHistory } from 'vue-router'
import { useSettingsStore } from '@/stores/settings'
import { useTripsStore } from '@/stores/trips'
import { loadJSON, saveJSON, STORAGE_KEYS } from '@/utils/storage'

type TripTab = 'days' | 'stamps'
const TABS: TripTab[] = ['days', 'stamps']

// Hash history: works on GitHub Pages under any sub-path and offline, with no server rewrites.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/splash', name: 'splash', component: () => import('@/views/SplashView.vue'), meta: { public: true } },
    { path: '/onboarding', name: 'onboarding', component: () => import('@/views/onboarding/OnboardingView.vue'), meta: { public: true } },
    { path: '/join/:code', name: 'join', component: () => import('@/views/JoinView.vue'), meta: { public: true } },
    { path: '/welcome', name: 'welcome', component: () => import('@/views/WelcomeView.vue'), meta: { public: true } },

    { path: '/', name: 'home', component: () => import('@/views/HomeView.vue') },
    {
      path: '/trip/:id', component: () => import('@/views/TripLayout.vue'), props: true,
      children: [
        { path: '', name: 'days', component: () => import('@/views/DaysView.vue'), props: true },
        // old address of the planner: the same screen, already in edit mode
        { path: 'planner', redirect: (to) => ({ name: 'days', params: to.params, query: to.query }) },
        { path: 'stamps', name: 'stamps', component: () => import('@/views/StampsView.vue'), props: true },
      ],
    },
    { path: '/trip/:id/booklet/new', name: 'booklet-create', component: () => import('@/views/BookletCreateView.vue'), props: true },
    { path: '/trip/:id/booklet', name: 'booklet', component: () => import('@/views/BookletView.vue'), props: true },

    { path: '/you', alias: '/settings', name: 'settings', component: () => import('@/views/settings/SettingsView.vue') },
    { path: '/settings/accessibility', name: 'settings-accessibility', component: () => import('@/views/settings/AccessibilityView.vue') },
    { path: '/settings/layout', redirect: '/settings/accessibility' }, // merged into one page
    { path: '/settings/reminders', name: 'settings-reminders', component: () => import('@/views/settings/RemindersView.vue') },
    { path: '/settings/language', name: 'settings-language', component: () => import('@/views/settings/LanguagePickerView.vue') },
    { path: '/settings/account', name: 'settings-account', component: () => import('@/views/settings/CreateAccountView.vue'), meta: { guest: true } },
    { path: '/settings/sync', name: 'settings-sync', component: () => import('@/views/settings/SyncBackupView.vue'), meta: { account: true } },
    { path: '/settings/cloud', redirect: '/settings/sync' },
    { path: '/settings/partner', name: 'settings-partner', component: () => import('@/views/settings/TravelPartnerView.vue'), meta: { account: true } },
    { path: '/settings/partner/invite', name: 'settings-partner-invite', component: () => import('@/views/settings/TravelPartnerInviteView.vue'), meta: { account: true } },
    { path: '/settings/privacy/delete', name: 'settings-delete', component: () => import('@/views/settings/DeleteConfirmView.vue'), meta: { account: true } },
    { path: '/settings/trips', name: 'settings-trips', component: () => import('@/views/settings/ManageTripsView.vue') },
    { path: '/settings/colors', redirect: '/settings/trips' }, // merged into Trips & colors
    { path: '/settings/privacy', name: 'settings-privacy', component: () => import('@/views/settings/PrivacyDataView.vue') },
    { path: '/settings/privacy/files', name: 'settings-files', component: () => import('@/views/settings/StoredFilesView.vue') },
    { path: '/settings/privacy/wipe', name: 'settings-wipe', component: () => import('@/views/settings/WipeConfirmView.vue') },
    { path: '/settings/help', name: 'settings-help', component: () => import('@/views/settings/HelpView.vue') },
    { path: '/settings/whats-new', name: 'settings-whats-new', component: () => import('@/views/settings/WhatsNewView.vue') },
    { path: '/settings/developer', name: 'settings-developer', component: () => import('@/views/settings/DeveloperView.vue') },
    { path: '/settings/about', name: 'settings-about', component: () => import('@/views/settings/AboutView.vue') },

    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

// True once the first navigation of this launch has finished; only before that is "the app was just opened".
let launched = false
router.beforeEach((to) => {
  const settings = useSettingsStore()
  // Opening the app (not tapping "all trips") with no address: go back to the trip and tab you were on, if it is still a live trip.
  // Not while a trip is being travelled: then Home comes first, with that trip's ticket pinned.
  if (!launched && to.name === 'home' && settings.state.onboarded && settings.state.reopenLast && !window.location.hash.replace('#', '').replace('/', '') && !liveTrip(useTripsStore().activeTrips, readClock())) {
    const last = loadJSON<{ id?: string; tab?: string } | null>(STORAGE_KEYS.lastPlace, null)
    const tab = last?.tab === 'today' || last?.tab === 'planner' ? 'days' : last?.tab // places saved before Days existed
    if (last?.id && TABS.includes(tab as TripTab) && useTripsStore().activeTrips.some((t) => t.id === last.id)) return { name: tab as TripTab, params: { id: last.id }, replace: true }
  }
  if (!settings.state.onboarded && !to.meta.public) return { name: 'splash' }
  if (to.meta.guest && settings.state.account) return { name: 'settings' } // already registered
  if (to.meta.account && !settings.state.account) return { name: 'home' } // sync, partner and delete need an account
})

// Remember the trip tab you are on (per device) for the redirect above.
router.afterEach((to, _from, failure) => {
  if (!failure) launched = true
  if (to.name === 'home') saveJSON(STORAGE_KEYS.lastPlace, { id: null, tab: 'home' }) // left on Home: a reload or relaunch stays on Home
  if ((to.name === 'days' || to.name === 'stamps') && typeof to.params.id === 'string') saveJSON(STORAGE_KEYS.lastPlace, { id: to.params.id, tab: to.name })
})
