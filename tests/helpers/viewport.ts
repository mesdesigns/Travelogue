import type { Page } from '@playwright/test'

/**
 * From 1024px wide the trip screens swap the idea drawer for a permanent ideas pane (see wide-layout.spec.ts).
 * The specs that exercise the drawer itself pin a narrower window on the desktop projects, so they keep testing it.
 * Phone projects are narrower already and are left alone.
 */
export async function useDrawerLayout(page: Page) {
  const vp = page.viewportSize()
  if (vp && vp.width >= 1024) await page.setViewportSize({ width: 900, height: vp.height })
}
