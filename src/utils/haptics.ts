// Tiny haptic feedback. Android Chrome uses the Vibration API. iOS Safari has none, but 17.4+ buzzes when an `<input type="checkbox" switch>`
// is toggled by a tap, so we click a hidden one (it only works inside a tap handler, which is where nearly every call comes from).
// Everywhere else this is a silent no-op, and it never throws.
import { prefersReducedMotion } from './motion'
type Kind = 'tick' | 'select' | 'success' | 'warn'
const PATTERNS: Record<Kind, number | number[]> = { tick: 8, select: 12, success: [10, 40, 18], warn: [20, 30, 20] }
/** How many switch clicks stand in for a pattern: iOS has one strength, so longer patterns are repeated taps. */
const CLICKS: Record<Kind, number> = { tick: 1, select: 1, success: 2, warn: 2 }

let label: HTMLLabelElement | null = null
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

function iosTap(kind: Kind) {
  if (!label || !label.isConnected) {
    const host = document.createElement('div')
    host.setAttribute('data-haptic', '')
    host.setAttribute('aria-hidden', 'true')
    host.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
    const input = document.createElement('input')
    input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1
    label = document.createElement('label')
    label.append(input); host.append(label); document.body.append(host)
  }
  // Clicking the label focuses the hidden input, which would pull the keyboard focus (and the next key press) away from
  // whatever the user is on, e.g. the trip wheel with a hardware keyboard. Put the focus back where it was.
  const tap = () => {
    const was = document.activeElement as HTMLElement | null
    label?.click()
    const now = document.activeElement as HTMLElement | null
    if (now === was) return
    if (was && was !== document.body && was.isConnected) was.focus({ preventScroll: true })
    else now?.blur()
  }
  tap()
  for (let i = 1; i < CLICKS[kind]; i++) setTimeout(tap, i * 60)
}

export function haptic(kind: Kind = 'tick'): void {
  try {
    if (typeof navigator === 'undefined') return
    if (prefersReducedMotion()) return
    if (typeof navigator.vibrate === 'function') navigator.vibrate(PATTERNS[kind])
    else if (typeof document !== 'undefined' && isIOS()) iosTap(kind)
  } catch { /* never let feedback break an action */ }
}
