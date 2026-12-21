// M3 ripple for `.state` / `.press` surfaces (see style.css): a soft circle grows from the touch point and fades.
// One delegated listener; the animation is on registered custom properties (--rr, --ripple-o), so it never fights the
// element's own `animation` (e.g. .pop-selected). Skipped under reduced motion.
const SELECTOR = '.state, .press'

function reduced(): boolean {
  return document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function installRipple(): void {
  document.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || reduced()) return
    const found = (e.target as Element | null)?.closest?.<HTMLElement>(SELECTOR)
    if (!found || (found as HTMLButtonElement).disabled || found.getAttribute('aria-disabled') === 'true' || !found.animate) return
    const el: HTMLElement = found
    const r = el.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const max = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y))
    const start = () => {
      cleanup()
      el.style.setProperty('--rx', `${x}px`)
      el.style.setProperty('--ry', `${y}px`)
      el.getAnimations().filter((a) => (a as Animation & { id: string }).id === 'ripple').forEach((a) => a.cancel())
      el.animate(
        [{ '--rr': '0px', '--ripple-o': 0.16 }, { '--rr': `${max}px`, '--ripple-o': 0 }],
        { duration: 520, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)', id: 'ripple' },
      )
    }
    // Touch: wait a beat so a scroll that starts on a row (pointercancel) does not flash a ripple; a tap (pointerup) starts it at once.
    if (e.pointerType !== 'touch') { start(); return }
    const timer = setTimeout(start, 90)
    // Function declarations (hoisted): `start()` calls cleanup() on the mouse path too, before the touch-only listeners exist.
    function stop() { cleanup(); clearTimeout(timer) }
    function cleanup() {
      el.removeEventListener('pointercancel', stop)
      el.removeEventListener('pointerup', onUp)
    }
    function onUp() { clearTimeout(timer); start() }
    el.addEventListener('pointercancel', stop, { once: true })
    el.addEventListener('pointerup', onUp, { once: true })
  }, { capture: true, passive: true })
}
