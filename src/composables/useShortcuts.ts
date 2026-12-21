import { onBeforeUnmount, onMounted, onScopeDispose, shallowRef } from 'vue'

// Desktop keyboard shortcuts. Single keys, no modifiers (so browser and OS shortcuts keep working), and only while nobody is typing
// and no dialog is open. The screen that is shown registers what "N" (new) does with `useShortcutAction`.

const primary = shallowRef<(() => void) | null>(null)
/** What the "N" shortcut does right now (add trip, add activity, add idea). Cleared again when the screen goes away. */
export const primaryShortcut = primary

export function useShortcutAction(run: () => void) {
  onMounted(() => { primary.value = run })
  onBeforeUnmount(() => { if (primary.value === run) primary.value = null })
}

const TYPING = 'input,textarea,select,[contenteditable=""],[contenteditable="true"],[role=textbox],[role=slider],[role=combobox]'
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || !!t.closest(TYPING))
/** A sheet, drawer or dialog is open: the keys belong to it. */
const dialogOpen = () => !!document.querySelector('[aria-modal="true"]')

export interface ShortcutHandlers { [key: string]: () => void }

/** Listens on the window while the calling component lives. Keys are matched case-insensitively. */
export function useShortcuts(handlers: () => ShortcutHandlers) {
  function onKey(e: KeyboardEvent) {
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
    if (e.shiftKey && e.key !== '?') return
    if (isTyping(e.target) || dialogOpen()) return
    const run = handlers()[e.key.toLowerCase()]
    if (!run) return
    e.preventDefault()
    run()
  }
  window.addEventListener('keydown', onKey)
  onScopeDispose(() => window.removeEventListener('keydown', onKey))
}
