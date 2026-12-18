// Tiny haptic feedback for supporting devices (Android Chrome etc.). iOS Safari has no Vibration API: this is a silent no-op there.
import { prefersReducedMotion } from './motion'
type Kind = 'tick' | 'select' | 'success' | 'warn'
const PATTERNS: Record<Kind, number | number[]> = { tick: 8, select: 12, success: [10, 40, 18], warn: [20, 30, 20] }

export function haptic(kind: Kind = 'tick'): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
    if (prefersReducedMotion()) return
    navigator.vibrate(PATTERNS[kind])
  } catch { /* never let feedback break an action */ }
}
