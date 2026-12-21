// Which layout the app shows. "auto" follows the device; the other three are chosen by the person (Settings -> Layout).
export const LAYOUT_MODES = ['auto', 'mobile', 'tablet', 'desktop'] as const
export type LayoutMode = (typeof LAYOUT_MODES)[number]
export type Layout = Exclude<LayoutMode, 'auto'>

export const isLayoutMode = (v: unknown): v is LayoutMode => typeof v === 'string' && (LAYOUT_MODES as readonly string[]).includes(v)

export interface ViewportInfo {
  width: number
  height: number
  /** The main pointer is a finger (phones, tablets), not a mouse or trackpad. */
  coarse: boolean
}

/** Phones are narrower than this (CSS px); a tablet or a small window starts here. */
export const TABLET_MIN = 700
/** Windows from this width with a mouse or trackpad get the desktop layout. */
export const DESKTOP_MIN = 1024

/**
 * What the device is, from its viewport and pointer:
 * - a touch device whose short side is below 600px is a phone, in either orientation (a phone turned sideways is still a phone);
 * - anything narrower than 700px is a phone-sized window;
 * - a mouse or trackpad and at least 1024px is a desktop;
 * - everything in between, and every big touch screen (an iPad turned sideways), is a tablet.
 */
export function detectLayout({ width, height, coarse }: ViewportInfo): Layout {
  if (coarse && Math.min(width, height) < 600) return 'mobile'
  if (width < TABLET_MIN) return 'mobile'
  if (!coarse && width >= DESKTOP_MIN) return 'desktop'
  return 'tablet'
}

export const resolveLayout = (mode: LayoutMode, viewport: ViewportInfo): Layout => (mode === 'auto' ? detectLayout(viewport) : mode)
