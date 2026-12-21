import { expect, test } from '@playwright/test'
import { mixColor } from '../helpers/color'
import { useDrawerLayout } from '../helpers/viewport'

// A saved color is labelled with the short name of the trip that wears it, so it is clear what the color now means.
test('saved color swatches carry the short name of their trip', async ({ page }) => {
  await useDrawerLayout(page)
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
  })
  await page.goto('/#/')
  const add = async (name: string, hex: string) => {
    await page.goto('/#/')
    await page.getByTestId('add-trip').click()
    const dialog = page.getByRole('dialog', { name: 'Add trip' })
    await dialog.getByLabel('Destination').fill(name)
    await mixColor(dialog, hex)
    // the chosen color already shows the trip's short name before saving
    await expect(dialog.locator(`[data-color="${hex}"]`)).toHaveAccessibleName(/Used by/)
    await dialog.getByTestId('trip-save').click()
    await expect(page).toHaveURL(/#\/trip\/.+/)
  }
  await add('Lisbon', '#2a4d8f')
  await add('Paris', '#be123c')
  await page.goto('/#/')
  await page.getByTestId('add-trip').click()
  const dialog = page.getByRole('dialog', { name: 'Add trip' })
  await expect(dialog.locator('[data-color="#2a4d8f"]')).toHaveAccessibleName(/Used by LIS/)
  await expect(dialog.locator('[data-color="#be123c"]')).toHaveAccessibleName(/Used by PAR/)
  await expect(dialog.locator('[data-color="#2a4d8f"] + [data-testid="swatch-tag"]')).toHaveText('LIS')
})
