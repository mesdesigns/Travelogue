import { createRouter, createWebHashHistory } from 'vue-router'
import { useSettingsStore } from '@/stores/settings'

// Hash history: works on GitHub Pages under any sub-path and offline, with no server rewrites.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/splash', name: 'splash', component: () => import('@/views/SplashView.vue'), meta: { public: true } },
    { path: '/onboarding', name: 'onboarding', component: () => import('@/views/onboarding/OnboardingView.vue'), meta: { public: true } },
    { path: '/welcome', name: 'welcome', component: () => import('@/views/WelcomeView.vue'), meta: { public: true } },

    { path: '/', name: 'home', component: () => import('@/views/HomeView.vue') },
    {
      path: '/trip/:id', component: () => import('@/views/TripLayout.vue'), props: true,
      children: [
        { path: '', name: 'today', component: () => import('@/views/TodayView.vue'), props: true },
        { path: 'planner', name: 'planner', component: () => import('@/views/PlannerView.vue'), props: true },
        { path: 'stamps', name: 'stamps', component: () => import('@/views/StampsView.vue'), props: true },
      ],
    },
    { path: '/trip/:id/booklet/new', name: 'booklet-create', component: () => import('@/views/BookletCreateView.vue'), props: true },
    { path: '/trip/:id/booklet', name: 'booklet', component: () => import('@/views/BookletView.vue'), props: true },

    { path: '/settings', name: 'settings', component: () => import('@/views/settings/SettingsView.vue') },
    { path: '/settings/accessibility', name: 'settings-accessibility', component: () => import('@/views/settings/AccessibilityView.vue') },
    { path: '/settings/language', name: 'settings-language', component: () => import('@/views/settings/LanguagePickerView.vue') },
    { path: '/settings/trips', name: 'settings-trips', component: () => import('@/views/settings/ManageTripsView.vue') },
    { path: '/settings/privacy', name: 'settings-privacy', component: () => import('@/views/settings/PrivacyDataView.vue') },
    { path: '/settings/privacy/files', name: 'settings-files', component: () => import('@/views/settings/StoredFilesView.vue') },
    { path: '/settings/privacy/wipe', name: 'settings-wipe', component: () => import('@/views/settings/WipeConfirmView.vue') },
    { path: '/settings/help', name: 'settings-help', component: () => import('@/views/settings/HelpView.vue') },
    { path: '/settings/about', name: 'settings-about', component: () => import('@/views/settings/AboutView.vue') },

    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => {
  const settings = useSettingsStore()
  if (!settings.state.onboarded && !to.meta.public) return { name: 'splash' }
})
