import { computed } from 'vue'
import { useLayout } from './useLayout'

/**
 * True in the tablet and desktop layouts: the trip screens show a second pane next to the tab (ideas, to-dos, progress) instead of
 * pushing that content into drawers. The CSS counterpart is the `roomy:` variant (see style.css). Tablet keeps the bottom dock.
 */
export function useWideScreen() {
  const { isTablet, isDesktop } = useLayout()
  return computed(() => isTablet.value || isDesktop.value)
}
