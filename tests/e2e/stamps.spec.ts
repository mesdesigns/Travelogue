import { expect, test, type Page } from '@playwright/test'

const TRIP = {
  id: 't1', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-05', colorIndex: 0, createdAt: 1,
  ideas: [], todos: [],
  activities: [
    { id: 'a1', title: 'Coffee in Le Marais', date: '2027-01-04', time: '09:00', category: 'food', done: false },
    { id: 'a2', title: 'Place des Vosges', date: '2027-01-04', category: 'walk', done: false },
    { id: 'a3', title: 'Louvre highlights', date: '2027-01-04', category: 'museum', done: false },
    { id: 'a4', title: 'Already stamped', date: '2027-01-04', category: 'sight', done: true, doneAt: 5 },
  ],
}

// The stamping rules depend on the date, so the tests pin it: noon on day 2 of the trip unless a test says otherwise.
const DAY2 = new Date(2027, 0, 4, 12)
async function seed(page: Page, trip: unknown = TRIP, now: Date = DAY2) {
  await page.clock.install({ time: now })
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if (!localStorage.getItem('travelogue-v2-trips'))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, trip)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
const ticket = (page: Page, title: string) => page.locator('[data-stamp-ticket] button[aria-pressed]', { hasText: title })

const MULTI = {
  ...TRIP, start: '2027-01-02', end: '2027-01-06',
  activities: [
    { id: 'p1', title: 'Forgot the market', date: '2027-01-02', category: 'shopping', done: false },
    { id: 'p2', title: 'Forgot the park', date: '2027-01-03', category: 'nature', done: false },
    { id: 't1', title: 'Today brunch', date: '2027-01-04', category: 'food', done: false },
    { id: 'f1', title: 'Tomorrow tower', date: '2027-01-05', category: 'sight', done: false },
    { id: 'f2', title: 'Last day lunch', date: '2027-01-06', category: 'food', done: false },
  ],
}

test.describe('stamps by day', () => {
  test('today is open, earlier days are collapsed catch-up lists, later days are greyed and cannot be stamped', async ({ page }) => {
    await seed(page, MULTI)
    await page.goto('/#/trip/t1/stamps')
    await expect(ticket(page, 'Today brunch')).toBeEnabled()
    // earlier days: collapsed, newest first, each with its own toggle
    const earlier = page.getByRole('group', { name: /Earlier days/ })
    const summaries = earlier.locator('summary')
    await expect(summaries).toHaveCount(2)
    await expect(summaries.nth(0)).toContainText('Sunday, 3 January')
    await expect(summaries.nth(1)).toContainText('Saturday, 2 January')
    await expect(ticket(page, 'Forgot the park')).toBeHidden()
    await summaries.nth(0).click()
    await expect(ticket(page, 'Forgot the park')).toBeEnabled()
    // later days: visible, disabled, with the reason written out
    await expect(page.getByText('You can stamp these on the day.')).toBeVisible()
    await expect(ticket(page, 'Tomorrow tower')).toBeDisabled()
    await expect(ticket(page, 'Last day lunch')).toBeDisabled()
  })

  test('a forgotten activity from an earlier day can still be stamped', async ({ page }) => {
    await seed(page, MULTI)
    await page.goto('/#/trip/t1/stamps')
    await page.getByRole('group', { name: /Earlier days/ }).locator('summary').nth(1).click()
    await ticket(page, 'Forgot the market').click()
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(true)
  })

  test('a future activity stays unstamped even when forced', async ({ page }) => {
    await seed(page, MULTI)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Tomorrow tower').click({ force: true })
    await page.waitForTimeout(400)
    expect((await stored(page)).activities[3].done).toBe(false)
  })

  test('the round nav button skips greyed future days', async ({ page }) => {
    await seed(page, { ...MULTI, activities: MULTI.activities.filter((a) => a.date > '2027-01-03') })
    await page.goto('/#/trip/t1/stamps')
    const fab = page.getByRole('button', { name: 'Stamp next activity' })
    await fab.click()
    await expect.poll(async () => (await stored(page)).activities.map((a: { done: boolean }) => a.done)).toEqual([true, false, false])
    await page.waitForTimeout(300)
    await fab.click() // nothing stampable left today: it says so and does not stamp tomorrow's
    await expect(page.getByText('Nothing left to stamp')).toBeVisible()
    expect((await stored(page)).activities.map((a: { done: boolean }) => a.done)).toEqual([true, false, false])
  })

  test('before the trip every day is greyed', async ({ page }) => {
    await seed(page, MULTI, new Date(2026, 11, 20, 12))
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('group', { name: /Earlier days/ })).toHaveCount(0)
    for (const title of ['Forgot the market', 'Today brunch', 'Last day lunch']) await expect(ticket(page, title)).toBeDisabled()
  })

  test('after the trip every day is an earlier day, still open for catch-up', async ({ page }) => {
    await seed(page, MULTI, new Date(2027, 1, 1, 12))
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('group', { name: /Earlier days/ }).locator('summary')).toHaveCount(5)
    await expect(page.getByText('You can stamp these on the day.')).toHaveCount(0)
  })
})

test.describe('stamps screen', () => {
  test('lists planned activities per day with progress and hides already stamped ones in a section', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('heading', { name: 'Stamps' })).toBeVisible()
    await expect(page.getByText('1 of 4 activities stamped')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Monday, 4 January' })).toBeVisible()
    await expect(page.getByText('2nd day').first()).toBeVisible()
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
    await expect(page.getByText('2 of 4 activities stamped')).toBeVisible()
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

  test('there is no add-activity button here: activities are only added on Today', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('heading', { name: 'Stamps' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add activity' })).toHaveCount(0)
  })

  test('the round nav button stamps the next planned activity, one by one', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    const fab = page.getByRole('button', { name: 'Stamp next activity' })
    await fab.click()
    await expect.poll(async () => (await stored(page)).activities.map((a: { done: boolean }) => a.done)).toEqual([true, false, false, true])
    await page.waitForTimeout(300)
    await fab.click() // the second planned one, not the one that was just stamped
    await expect.poll(async () => (await stored(page)).activities.map((a: { done: boolean }) => a.done)).toEqual([true, true, false, true])
  })

  test('the round nav button says so when nothing is left to stamp', async ({ page }) => {
    await seed(page, { ...TRIP, activities: TRIP.activities.map((a) => ({ ...a, done: true, doneAt: 5 })) })
    await page.goto('/#/trip/t1/stamps')
    await page.getByRole('button', { name: 'Stamp next activity' }).click()
    await expect(page.getByText('Nothing left to stamp')).toBeVisible()
  })

  test('empty trip shows an empty state and no booklet shortcut', async ({ page }) => {
    await seed(page, { ...TRIP, activities: [] })
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByText('Nothing to stamp yet')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Conclude trip' })).toHaveCount(0)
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
    await expect(page.getByText('2 of 4 activities stamped')).toBeVisible()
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
