import { reactive } from 'vue'

/**
 * Live progress (0..1) of the dock's "hold the tab and swipe up" gesture. The drawer or sheet that the gesture opens
 * reads it and follows the finger, so it rises with the swipe instead of popping in on release.
 */
export const dockPull = reactive<{ tab: string | null; progress: number }>({ tab: null, progress: 0 })

/** Pixels of finger travel that lift a drawer all the way up. */
export const DOCK_PULL_TRAVEL = 140

export function setDockPull(tab: string | null, progress = 0) {
  dockPull.tab = progress > 0 ? tab : null
  dockPull.progress = progress > 0 ? Math.min(1, progress) : 0
}

/** The pull progress for one tab (0 when another tab, or no gesture, is active). */
export const pullOf = (tab: string) => (dockPull.tab === tab ? dockPull.progress : 0)
