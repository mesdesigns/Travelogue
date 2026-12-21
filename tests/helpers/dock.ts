import type { Page } from '@playwright/test'

/** The Planner's "Ideas" chip toggles the idea drawer (it is data-drawer-ignore, like the old round button was). */
export const ideasChip = (page: Page) => page.getByRole('button', { name: /^Ideas, \d+ saved$/ })
/** Clicks the chip and waits for the drawer to finish sliding in, so positions measured afterwards are final. */
export async function openIdeas(page: Page) {
  await ideasChip(page).click()
  const drawer = page.getByRole('region', { name: 'Plan' })
  await drawer.waitFor()
  await drawer.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => undefined))))
}

/** The dock shortcut by keyboard: focus the tab you are on and press Up (Today = add activity, Planner = idea drawer, Stamps = conclude). */
export async function dockShortcut(page: Page) {
  const tab = page.getByRole('navigation', { name: 'Trip navigation' }).locator('a[aria-current="page"]')
  await tab.focus()
  await tab.press('ArrowUp')
}

/** The same shortcut by touch/mouse: hold the current tab, then swipe up. */
export async function dockSwipeUp(page: Page, { hold = 320, rise = 90 } = {}) {
  const box = (await page.getByRole('navigation', { name: 'Trip navigation' }).locator('a[aria-current="page"]').boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.waitForTimeout(hold)
  await page.mouse.move(x, y - rise / 2, { steps: 4 })
  await page.mouse.move(x, y - rise, { steps: 4 })
  await page.mouse.up()
}

/** Adds an activity to the shown day through the plan drawer (opened with the dock shortcut), then closes the drawer. */
export async function addViaPlanDrawer(page: Page, text: string) {
  await dockShortcut(page)
  const drawer = page.getByRole('region', { name: 'Plan' })
  await drawer.waitFor()
  await drawer.getByLabel('What do you want to do?').fill(text)
  await drawer.getByTestId('add-to-day').click()
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'hidden' })
}
