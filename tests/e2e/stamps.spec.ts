import { expect, test, type Page } from '@playwright/test'

const TRIP = {
  id: 't1', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-05', colorIndex: 0, createdAt: 1,
  ideas: [], todos: [],
  activities: [
    { id: 'a1', title: 'Coffee in Le Marais', date: '2027-01-03', time: '09:00', category: 'food', done: false },
    { id: 'a2', title: 'Place des Vosges', date: '2027-01-03', category: 'walk', done: false },
    { id: 'a3', title: 'Louvre highlights', date: '2027-01-04', category: 'museum', done: false },
    { id: 'a4', title: 'Already stamped', date: '2027-01-04', category: 'sight', done: true, doneAt: 5 },
  ],
}

async function seed(page: Page, trip: unknown = TRIP) {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if (!localStorage.getItem('travelogue-v2-trips'))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, trip)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
const ticket = (page: Page, title: string) => page.locator('[data-stamp-ticket] button[aria-pressed]', { hasText: title })

test.describe('stamps screen', () => {
  test('lists planned activities per day with progress and hides already stamped ones in a section', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('heading', { name: 'Stamps' })).toBeVisible()
    await expect(page.getByText('1/4 planned ideas stamped')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Sunday, 3 January' })).toBeVisible()
    await expect(page.getByText('1st day')).toBeVisible()
    await expect(ticket(page, 'Coffee in Le Marais')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByText('Stamped (1)')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Trip navigation' })).toBeVisible()
  })

  test('tapping stamps at once, shows Undo, and undo restores the ticket', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').click()
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(true)
    const undo = page.getByRole('button', { name: 'Undo stamp for Coffee in Le Marais' })
    await expect(undo).toBeVisible({ timeout: 2500 })
    await expect(page.getByRole('status').filter({ hasText: 'Stamped: Coffee in Le Marais' })).toHaveCount(1)
    await undo.click()
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(false)
    await expect(ticket(page, 'Coffee in Le Marais')).toHaveAttribute('aria-pressed', 'false')
  })

  test('a stamped ticket leaves the list and moves to the stamped section; progress updates', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Place des Vosges').click()
    await expect(page.getByText('2/4 planned ideas stamped')).toBeVisible()
    await expect(page.getByText('Stamped (1)')).toBeVisible() // still animating: not yet in the section
    await expect(page.getByText('Stamped (2)')).toBeVisible({ timeout: 6000 })
    await expect(page.locator('[data-stamp-ticket][data-phase="done"]')).toHaveCount(0)
  })

  test('works with the keyboard (Space) and exposes aria-pressed', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Louvre highlights').focus()
    await page.keyboard.press('Space')
    await expect.poll(async () => (await stored(page)).activities[2].done).toBe(true)
    await expect(ticket(page, 'Louvre highlights')).toHaveAttribute('aria-pressed', 'true')
  })

  test('a double tap does not instantly undo the stamp', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').dblclick()
    await page.waitForTimeout(200)
    expect((await stored(page)).activities[0].done).toBe(true)
  })

  test('a later tap while animating undoes the stamp', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    const t = ticket(page, 'Coffee in Le Marais')
    await t.click()
    await page.waitForTimeout(500)
    await t.click({ force: true })
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(false)
  })

  test('reduced motion skips the animation and goes straight to the undo bar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').click()
    await expect(page.locator('[data-stamp-ticket][data-phase="gone"]')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Undo stamp for Coffee in Le Marais' })).toBeVisible()
  })

  test('a stamped ticket can be un-stamped later with an undoable toast', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await page.getByText('Stamped (1)').click()
    await page.locator('details button[aria-pressed="true"]', { hasText: 'Already stamped' }).click()
    await expect.poll(async () => (await stored(page)).activities[3].done).toBe(false)
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect.poll(async () => (await stored(page)).activities[3].done).toBe(true)
  })

  test('the + button opens the add-activity sheet', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await page.getByRole('button', { name: 'Add activity' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('empty trip shows an empty state and no booklet shortcut', async ({ page }) => {
    await seed(page, { ...TRIP, activities: [] })
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByText('Nothing to stamp yet')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create booklet' })).toHaveCount(0)
  })

  test('unknown trip redirects home', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/nope/stamps')
    await expect(page).toHaveURL(/#\/$/)
  })

  test('stamps survive a reload', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').click()
    await page.waitForTimeout(5000)
    await page.reload()
    await expect(page.getByText('2/4 planned ideas stamped')).toBeVisible()
  })

  test('has no horizontal overflow on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').click()
    await page.waitForTimeout(900)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
})
