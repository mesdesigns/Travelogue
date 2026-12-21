import type { Page } from '@playwright/test'

/**
 * On a tablet or desktop layout (a window from 700px wide) the trip screens swap the idea drawer for a permanent ideas pane
 * (see wide-layout.spec.ts). The specs that exercise the drawer itself pin a phone-sized window on the desktop projects, so they
 * keep testing it. Phone projects are narrower already and are left alone.
 */
export async function useDrawerLayout(page: Page) {
  const vp = page.viewportSize()
  if (vp && vp.width >= 700) await page.setViewportSize({ width: 600, height: vp.height })
}
