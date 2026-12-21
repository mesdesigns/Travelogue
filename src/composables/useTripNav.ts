import { inject, onBeforeUnmount, onMounted, provide, ref, type InjectionKey, type Ref } from 'vue'

type Action = () => void
const KEY: InjectionKey<Ref<Action | null>> = Symbol('tripNavAction')

/** Used by TripLayout: holds the handler for the nav bar's round action button (varies per tab). */
export function provideTripNav() {
  const action = ref<Action | null>(null)
  provide(KEY, action)
  return action
}

/** Used by a tab view: register what the nav bar's action button does while this tab is shown. */
export function useTripNavAction(fn: Action) {
  const action = inject(KEY, null)
  onMounted(() => { if (action) action.value = fn })
  onBeforeUnmount(() => { if (action && action.value === fn) action.value = null })
}

/** Days screen mode, so the dock can name what its shortcut does (view: add an activity, edit: the idea drawer). */
export const daysMode = ref<'view' | 'edit'>('view')
