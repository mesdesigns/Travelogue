import { onBeforeUnmount, watch, type Ref } from 'vue'

/**
 * Calls `onOutside` when the page outside `el` is tapped (or clicked) while `active` is true.
 * Only a deliberate tap counts: a press that starts and ends outside, barely moves and is short. A scroll or a drag
 * (the browser cancels the pointer) never closes anything. Elements matching `ignore` (the buttons that open and close the
 * thing themselves) are left to do their own job, so a toggle never fights the outside tap.
 */
export function useOutsideTap(el: Ref<HTMLElement | null>, active: Ref<boolean>, onOutside: () => void, ignore = '[data-drawer-ignore]') {
  let down: { x: number; y: number; t: number; id: number } | null = null
  const outside = (target: EventTarget | null) => {
    const n = target as Node | null
    if (!n || !el.value || el.value.contains(n)) return false
    return !(n instanceof Element && n.closest(`${ignore}, [role="dialog"], [role="alertdialog"], [data-toast]`))
  }
  const onDown = (e: PointerEvent) => { down = outside(e.target) ? { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId } : null }
  const onUp = (e: PointerEvent) => {
    const d = down; down = null
    if (!d || d.id !== e.pointerId || !outside(e.target)) return
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || e.timeStamp - d.t > 600) return
    onOutside()
  }
  const onCancel = () => { down = null }
  const on = () => { document.addEventListener('pointerdown', onDown, true); document.addEventListener('pointerup', onUp, true); document.addEventListener('pointercancel', onCancel, true) }
  const off = () => { document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('pointerup', onUp, true); document.removeEventListener('pointercancel', onCancel, true); down = null }
  watch(active, (a) => (a ? on() : off()), { immediate: true })
  onBeforeUnmount(off)
}
