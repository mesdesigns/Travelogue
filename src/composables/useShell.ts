import { inject, provide, ref, type InjectionKey, type Ref } from 'vue'

const KEY: InjectionKey<Readonly<Ref<boolean>>> = Symbol('desktopShell')

/** App provides whether the screen is rendered inside the desktop shell (sidebar + content). */
export const provideShell = (inShell: Readonly<Ref<boolean>>) => provide(KEY, inShell)
/** True when this screen sits in the desktop shell, which already has the sidebar and the top bar. */
export const useInShell = () => inject(KEY, ref(false))
