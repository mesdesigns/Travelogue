import { computed, reactive } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { detectLayout, resolveLayout, type Layout } from '@/utils/layout'

// One shared, reactive look at the screen (width, height, finger or mouse). Listeners are added once.
const viewport = reactive({ width: 1024, height: 768, coarse: false })
let started = false
function measure() {
  viewport.width = window.innerWidth
  viewport.height = window.innerHeight
  viewport.coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
}
function start() {
  if (started || typeof window === 'undefined') return
  started = true
  measure()
  window.addEventListener('resize', measure, { passive: true })
  window.addEventListener('orientationchange', measure, { passive: true })
  window.matchMedia?.('(pointer: coarse)').addEventListener?.('change', measure)
}

/** The layout the device calls for, ignoring the person's choice. Shown next to "Auto" in Settings. */
export function useDetectedLayout() {
  start()
  return computed<Layout>(() => detectLayout(viewport))
}

/** The layout in use: the person's choice from Settings, or (Auto) what the device is. */
export function useLayout() {
  start()
  const settings = useSettingsStore()
  const layout = computed<Layout>(() => resolveLayout(settings.state.layoutMode, viewport))
  return {
    layout,
    isMobile: computed(() => layout.value === 'mobile'),
    isTablet: computed(() => layout.value === 'tablet'),
    isDesktop: computed(() => layout.value === 'desktop'),
  }
}
