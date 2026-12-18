import { onBeforeUnmount, onMounted, ref } from 'vue'

// Fields that bring up the on-screen keyboard (a checkbox, slider or button does not).
const TEXTY = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=file]):not([type=color]),textarea,[contenteditable=""],[contenteditable=true]'

/**
 * True while the on-screen keyboard is up. Two signals, because browsers disagree:
 * the visual viewport got noticeably shorter than the layout viewport, or (touch devices) a text field has focus.
 */
export function useKeyboardOpen() {
  const open = ref(false)
  const vv = window.visualViewport
  const coarse = window.matchMedia?.('(pointer: coarse)')
  let shrunk = false, focused = false, timer: ReturnType<typeof setTimeout> | undefined
  const apply = () => { open.value = shrunk || focused }
  const update = () => { shrunk = !!vv && window.innerHeight - vv.height - vv.offsetTop > 120; apply() }
  const onIn = (e: FocusEvent) => {
    if (!coarse?.matches) return
    clearTimeout(timer)
    if ((e.target as HTMLElement | null)?.matches?.(TEXTY)) { focused = true; apply() }
  }
  const onOut = () => {
    clearTimeout(timer)
    // focus moving from one field to the next must not flash the dock back in
    timer = setTimeout(() => { focused = !!document.activeElement?.matches?.(TEXTY) && !!coarse?.matches; apply() }, 120)
  }
  onMounted(() => {
    vv?.addEventListener('resize', update); vv?.addEventListener('scroll', update)
    document.addEventListener('focusin', onIn); document.addEventListener('focusout', onOut)
    update()
  })
  onBeforeUnmount(() => {
    vv?.removeEventListener('resize', update); vv?.removeEventListener('scroll', update)
    document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut)
    clearTimeout(timer)
  })
  return open
}
