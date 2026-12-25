import type { Page } from '@playwright/test'

/** The Planner's "Ideas" chip toggles the idea drawer (it is data-drawer-ignore, like the old round button was). */
export const ideasChip = (page: Page) => page.getByRole('button', { name: /^Ideas, \d+ saved$/ })
/** Clicks the chip and waits for the drawer to finish sliding in, so positions measured afterwards are final. */
export async function openIdeas(page: Page) {
  await ideasChip(page).click()
  const drawer = page.getByRole('region', { name: 'Ideas', exact: true })
  await drawer.waitFor()
  await drawer.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => undefined))))
  // the day may scroll up out of the tray's way: wait until the page has stopped moving
  await page.evaluate(() => new Promise<void>((done) => { let last = -1, still = 0; const tick = () => { if (window.scrollY === last) still++; else { still = 0; last = window.scrollY } if (still > 12) done(); else requestAnimationFrame(tick) }; tick() }))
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

/**
 * Adds an activity to the shown day the way the app does it now: open the plan drawer (dock shortcut), save the text as an idea,
 * open that idea and plan it ("Plan it"), then close the drawer. `title` is what the idea is called when the text carries a time or tag.
 */
export async function addViaPlanDrawer(page: Page, text: string, title = text) {
  await dockShortcut(page)
  const drawer = page.getByRole('region', { name: 'Ideas', exact: true })
  await drawer.waitFor()
  await drawer.getByLabel('What do you want to do?').fill(text)
  await drawer.getByRole('button', { name: 'Save as idea' }).click()
  await drawer.getByRole('button', { name: title }).click()
  await drawer.getByRole('button', { name: 'Details' }).click()
  const sheet = page.getByRole('dialog', { name: 'Plan this idea' })
  await sheet.getByRole('button', { name: 'Plan it' }).click()
  await sheet.waitFor({ state: 'hidden' }) // Esc only reaches the drawer once the sheet in front of it has gone
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'hidden' })
}
