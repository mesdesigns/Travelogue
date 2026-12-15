import { expect, test, type Page } from '@playwright/test'

const trip = (id: string, destination: string, code: string, start: string, end: string, colorIndex = 0, booklet = false) => ({
  id, destination, code, start, end, colorIndex, activities: [], ideas: [], todos: [], createdAt: 1,
  ...(booklet ? { booklet: { createdAt: 2 } } : {}),
})
const iso = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

async function seed(page: Page, trips: unknown[] = [], selectedId: string | null = null) {
  await page.addInitScript(([tr, sel]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if ((tr as unknown[]).length) localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: tr, selectedId: sel }))
  }, [trips, selectedId] as const)
}

test('empty state: callouts and add-trip flow persists across reload', async ({ page }) => {
  await seed(page)
  await page.goto('/#/')
  await expect(page.getByText('You currently don’t have any trips.')).toBeVisible()
  await expect(page.getByText('You don’t have booklets yet.')).toBeVisible()
  await page.getByTestId('add-trip').click()
  const dialog = page.getByRole('dialog', { name: 'Add trip' })
  await expect(dialog).toBeVisible()
  // destination is required
  await dialog.getByTestId('trip-save').click()
  await expect(dialog.getByRole('alert')).toContainText('Enter a destination')
  await dialog.getByLabel('Destination').fill('Lisbon')
  await dialog.getByRole('radio', { name: 'Blue' }).click()
  await dialog.getByTestId('trip-save').click()
  await expect(page).toHaveURL(/#\/trip\/.+/)
  await page.goto('/#/')
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.reload()
  await expect(page.getByRole('option', { name: /Lisbon/ })).toBeVisible()
})

test('date range calendar: pick a range with the keyboard and apply', async ({ page }) => {
  await seed(page)
  await page.goto('/#/')
  await page.getByTestId('add-trip').click()
  await page.getByTestId('date-field').click()
  const grid = page.getByRole('grid')
  await expect(grid).toBeVisible()
  await page.getByRole('combobox', { name: 'Month' }).selectOption('2')
  await page.getByRole('combobox', { name: 'Year' }).selectOption({ index: 2 })
  await grid.getByRole('button', { name: /^\w+day 10 March/ }).click()
  await grid.getByRole('button', { name: /^\w+day 14 March/ }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByTestId('date-field')).toContainText('10–14 Mar')
  await expect(page.getByText('5 days in total')).toBeVisible()
})

test('carousel: select neighbour by tap and keyboard, open selected, many trips', async ({ page }) => {
  const trips = [
    trip('a', 'Berlin', 'BER', iso(5), iso(8), 3), trip('b', 'Lisbon', 'LIS', iso(13), iso(16), 1),
    trip('c', 'Paris', 'PAR', iso(20), iso(28), 0), trip('d', 'Rome', 'ROM', iso(54), iso(57), 2),
    trip('e', 'A destination with an extremely long name that must truncate gracefully', 'ADE', iso(90), iso(94), 4),
    trip('f', 'Tokyo', 'TYO', iso(120), iso(130), 4),
  ]
  await seed(page, trips, 'c')
  await page.goto('/#/')
  const opts = page.getByRole('option')
  await expect(opts).toHaveCount(6)
  await expect(page.getByRole('option', { name: /^Paris/ })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('option', { name: /^Lisbon/ }).click({ force: true })
  await expect(page.getByRole('option', { name: /^Lisbon/ })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('listbox').focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option', { name: /^Paris/ })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('End')
  await expect(page.getByRole('option', { name: /^Tokyo/ })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/trip\/f$/)
})

test('booklets row only lists concluded trips and opens the booklet', async ({ page }) => {
  await seed(page, [trip('a', 'Berlin', 'BER', iso(5), iso(8)), trip('z', 'Paris', 'PAR', iso(-30), iso(-25), 0, true)], 'a')
  await page.goto('/#/')
  await expect(page.getByTestId('booklets').getByRole('link', { name: /Paris/ })).toBeVisible()
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.getByTestId('booklets').getByRole('link').click()
  await expect(page).toHaveURL(/#\/trip\/z\/booklet$/)
})

test('settings button navigates', async ({ page }) => {
  await seed(page)
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page).toHaveURL(/#\/settings$/)
})
