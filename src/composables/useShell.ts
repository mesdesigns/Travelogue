import { inject, provide, ref, type InjectionKey, type Ref } from 'vue'

const KEY: InjectionKey<Readonly<Ref<boolean>>> = Symbol('desktopShell')
const ACTIONS: InjectionKey<{ openShortcuts: () => void }> = Symbol('desktopShellActions')

/** App provides whether the screen is rendered inside the desktop shell (top bar + content, no sidebar). */
export const provideShell = (inShell: Readonly<Ref<boolean>>) => provide(KEY, inShell)
/** True when this screen sits in the desktop shell, which already has the top bar. */
export const useInShell = () => inject(KEY, ref(false))

/** The shell provides what the top bar can trigger (the shortcuts dialog lives in the shell). */
export const provideShellActions = (a: { openShortcuts: () => void }) => provide(ACTIONS, a)
export const useShellActions = () => inject(ACTIONS, { openShortcuts: () => {} })
