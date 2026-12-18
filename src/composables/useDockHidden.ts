import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue'

// How many drawers / sheets / drags are open right now. While it is above zero the bottom dock slides away
// (it would sit on top of the drawer, and a drawer is a task of its own).
const count = ref(0)
export const dockHiddenByOverlay = computed(() => count.value > 0)

/** Hides the trip dock while `active` is true (and when the component goes away). */
export function useHideDock(active: Ref<boolean>) {
  let on = false
  const set = (v: boolean) => { if (v === on) return; on = v; count.value += v ? 1 : -1 }
  watch(active, set, { immediate: true, flush: 'sync' })
  onBeforeUnmount(() => set(false))
}
