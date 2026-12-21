import { expect, test, type Page } from '@playwright/test'

// Desktop has no drawers: what is a bottom sheet on phone and tablet is a centered dialog with a close button.
test.beforeEach(({}, info) => { test.skip(!/desktop/.test(info.project.name), 'mouse devices only') })

async function open(page: Page, layoutMode: 'desktop' | 'tablet') {
  await page.addInitScript((mode) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: mode }))
  }, layoutMode)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/#/')
  await page.getByTestId('add-trip').first().click()
  return page.getByRole('dialog')
}

test('desktop: a centered dialog with a close button, no grab handle', async ({ page }) => {
  const dialog = await open(page, 'desktop')
  await expect(dialog).toBeVisible()
  await page.waitForTimeout(600) // entrance animation
  const box = (await dialog.boundingBox())!
  const vp = page.viewportSize()!
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(2)
  expect(box.y + box.height).toBeLessThan(vp.height - 16) // floats, not docked to the bottom edge
  expect(box.y).toBeGreaterThan(8)
  await expect(dialog.locator('.touch-none')).toHaveCount(0)
  const close = dialog.getByRole('button', { name: 'Close' })
  const cb = (await close.boundingBox())!
  expect(cb.width).toBeGreaterThanOrEqual(44)
  await close.click()
  await expect(dialog).toHaveCount(0)
})

test('desktop: Esc and a click on the backdrop close it', async ({ page }) => {
  const dialog = await open(page, 'desktop')
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.getByTestId('add-trip').first().click()
  await expect(dialog).toBeVisible()
  await page.mouse.click(10, 10)
  await expect(dialog).toHaveCount(0)
})

test('tablet keeps the bottom sheet (grab handle, docked to the bottom)', async ({ page }) => {
  const dialog = await open(page, 'tablet')
  await expect(dialog).toBeVisible()
  await page.waitForTimeout(700)
  const box = (await dialog.boundingBox())!
  expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height)
  await expect(dialog.locator('.touch-none')).toHaveCount(1)
  await expect(dialog.getByRole('button', { name: 'Close' })).toHaveCount(0)
})
