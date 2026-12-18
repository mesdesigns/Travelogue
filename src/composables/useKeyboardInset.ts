import { onBeforeUnmount, onMounted } from 'vue'
import { scrollBehavior } from '@/utils/motion'

/**
 * Exposes the on-screen keyboard height as the CSS variable --keyboard-inset so fixed UI
 * (sheets, toasts, bottom bars) can lift above it. Uses visualViewport (iOS Safari, Chrome Android);
 * browsers without it simply report 0. Also scrolls a focused field into view.
 */
export function useKeyboardInset() {
  const vv = window.visualViewport
  const update = () => {
    if (!vv) return
    const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
    document.documentElement.style.setProperty('--keyboard-inset', `${Math.round(inset)}px`)
  }
  const onFocusIn = (e: FocusEvent) => {
    const el = e.target as HTMLElement
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: scrollBehavior() }), 300)
  }
  onMounted(() => { vv?.addEventListener('resize', update); vv?.addEventListener('scroll', update); document.addEventListener('focusin', onFocusIn); update() })
  onBeforeUnmount(() => { vv?.removeEventListener('resize', update); vv?.removeEventListener('scroll', update); document.removeEventListener('focusin', onFocusIn) })
}
