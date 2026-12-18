/**
 * Single answer to "should anything move?": the in-app Reduce motion switch (class on <html>, see App.vue)
 * or the device setting. CSS animations are neutralised in style.css; this is for motion driven from JS.
 */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion')) return true
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Scroll behaviour for programmatic scrolling: never animated when motion is reduced. */
export const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth')
