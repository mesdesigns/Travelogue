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
    const el = (e.target as Element | null)?.closest?.<HTMLElement>(SELECTOR)
    if (!el || (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true' || !el.animate) return
    const r = el.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const max = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y))
    el.style.setProperty('--rx', `${x}px`)
    el.style.setProperty('--ry', `${y}px`)
    el.getAnimations().filter((a) => (a as CSSAnimation & { id: string }).id === 'ripple').forEach((a) => a.cancel())
    el.animate(
      [{ '--rr': '0px', '--ripple-o': 0.16 }, { '--rr': `${max}px`, '--ripple-o': 0 }],
      { duration: 520, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)', id: 'ripple' },
    )
  }, { capture: true, passive: true })
}
