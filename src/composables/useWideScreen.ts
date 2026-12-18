import { ref } from 'vue'

// From this width the trip screens show a second pane next to the tab (ideas, to-dos, progress) instead of
// pushing that content into drawers. Keep in sync with the `lg:` breakpoint (64rem) that the layout classes use.
const WIDE = '(min-width: 1024px)'
const wide = ref(false)
let started = false

/** True on wide screens (laptop and up). One shared listener; the value is correct from the first render. */
export function useWideScreen() {
  if (!started && typeof window !== 'undefined' && window.matchMedia) {
    started = true
    const mq = window.matchMedia(WIDE)
    wide.value = mq.matches
    mq.addEventListener('change', (e) => { wide.value = e.matches })
  }
  return wide
}
