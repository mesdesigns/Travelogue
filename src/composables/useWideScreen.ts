import { useLayout } from './useLayout'

/**
 * True in the desktop layout: the trip screens show a second pane next to the tab (ideas, to-dos, progress) instead of
 * pushing that content into drawers. The CSS counterpart is the `desktop:` variant (see style.css).
 */
export function useWideScreen() {
  return useLayout().isDesktop
}
