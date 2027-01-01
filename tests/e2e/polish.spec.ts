import { expect, test, type Page } from '@playwright/test'
import { dockShortcut, openIdeas } from '../helpers/dock'
import { useDrawerLayout } from '../helpers/viewport'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }

type Trip = Record<string, unknown>
const trip = (id: string, o: Trip = {}): Trip => ({
  id, destination: id === 't1' ? 'Paris' : `Trip ${id}`, code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 0,
  activities: [], ideas: [], todos: [], createdAt: 1, ...o,
})
async function seed(page: Page, trips: Trip[], settings: Trip = {}) {
  await page.addInitScript(([t, s]) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, ...(s as object) }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: t, selectedId: (t as { id: string }[])[0]?.id ?? null }))
  }, [trips, settings] as const)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])

test.describe('natural language ideas and tags', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // the idea drawer is the phone layout
  test('a sentence becomes a tagged idea that remembers its time and plans into the evening', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const drawer = page.getByRole('region', { name: 'Ideas', exact: true })
    await drawer.getByLabel('What do you want to do?').fill('Go to "Musée d’Orsay" at 17:30')
    await expect(drawer.getByTestId('idea-preview')).toHaveText('Adds: Musée d’Orsay · Sights & culture · Evening 17:30')
    await expect(drawer.getByRole('radio', { name: 'Sights & culture' })).toHaveAttribute('aria-checked', 'true')
    await drawer.getByRole('button', { name: 'Save as idea' }).click()
    expect((await stored(page)).ideas[0]).toMatchObject({ title: 'Musée d’Orsay', category: 'culture', time: '17:30' })
    await expect(drawer.getByRole('button', { name: /Musée d’Orsay/ })).toContainText('17:30 · Sights & culture')

    // planning it keeps the time, so it lands in the evening
    await drawer.getByRole('button', { name: /Musée d’Orsay/ }).click()
    await drawer.getByRole('button', { name: 'Details' }).click()
    const sheet = page.getByRole('dialog', { name: 'Plan this idea' })
    await expect(sheet.getByRole('spinbutton', { name: 'Hour' })).toHaveAttribute('aria-valuetext', '17:30')
    await expect(sheet.getByRole('button', { name: 'Evening' })).toHaveAttribute('aria-pressed', 'true')
    await sheet.getByRole('button', { name: 'Plan it' }).click()
    expect((await stored(page)).activities[0]).toMatchObject({ title: 'Musée d’Orsay', category: 'culture', time: '17:30' })
    await expect(page.getByRole('heading', { name: 'Evening' })).toBeVisible()
  })

  test('plain text stays plain, and a tag picked by hand beats the guess', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const drawer = page.getByRole('region', { name: 'Ideas', exact: true })
    await drawer.getByLabel('What do you want to do?').fill('Louvre')
    await expect(drawer.getByTestId('idea-preview')).toHaveCount(0)
    await drawer.getByRole('button', { name: 'Save as idea' }).click()
    await drawer.getByLabel('What do you want to do?').fill('Dinner at 8:30pm')
    await expect(drawer.getByRole('radio', { name: 'Food & drink' })).toHaveAttribute('aria-checked', 'true')
    await drawer.getByRole('radio', { name: 'Events' }).click()
    await drawer.getByRole('button', { name: 'Save as idea' }).click()
    const ideas = (await stored(page)).ideas
    expect(ideas[0]).toMatchObject({ title: 'Louvre', category: 'other' })
    expect(ideas[0].time).toBeUndefined()
    expect(ideas[1]).toMatchObject({ title: 'Dinner', category: 'events', time: '20:30' })
  })

  test('the tag list is the merged set', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    await page.getByLabel('What do you want to do?').focus() // the tags come with writing
    const labels = await page.getByRole('region', { name: 'Ideas', exact: true }).getByRole('radio').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
    expect(labels).toEqual(['Food & drink', 'Sights & culture', 'Nature & outdoors', 'Shopping', 'Events', 'Cozy time', 'Other'])
  })
})

test.describe('time picker', () => {
  test('part of the day first, exact time optional', async ({ page }) => {
    await seed(page, [trip('t1', { activities: [{ id: 'a', title: 'Boat trip', date: plus(0), category: 'other', done: false }] })])
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: /Boat trip/ }).click()
    const dialog = page.getByRole('dialog', { name: 'Edit activity' })
    await dialog.getByRole('button', { name: 'Afternoon' }).click()
    await expect(dialog.getByRole('spinbutton', { name: 'Hour' })).toHaveAttribute('aria-valuetext', '14:00')
    for (let i = 0; i < 4; i++) await dialog.getByRole('button', { name: 'Hour earlier' }).click()
    for (let i = 0; i < 9; i++) await dialog.getByRole('button', { name: 'Minutes later' }).click()
    await expect(dialog.getByRole('spinbutton', { name: 'Hour' })).toHaveAttribute('aria-valuetext', '10:45')
    await expect(dialog.getByRole('button', { name: 'Morning' })).toHaveAttribute('aria-pressed', 'true')
    await dialog.getByRole('button', { name: 'Save' }).click()
    expect((await stored(page)).activities[0]).toMatchObject({ title: 'Boat trip', time: '10:45' })
  })

  test('every control is at least 44px tall', async ({ page }) => {
    await seed(page, [trip('t1', { activities: [{ id: 'a', title: 'Boat trip', date: plus(0), category: 'other', done: false }] })])
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: /Boat trip/ }).click()
    const dialog = page.getByRole('dialog', { name: 'Edit activity' })
    await expect(dialog.getByRole('button', { name: 'Evening' })).toBeVisible()
    for (const l of [dialog.getByRole('button', { name: 'No time' }), dialog.getByRole('button', { name: 'Evening' }), dialog.getByRole('button', { name: 'Hour later' })]) {
      // Layout height, not boundingBox(): the pressed/selected `pop` animation briefly scales a control (44px -> 43.2px) and made this flaky.
      expect(await l.evaluate((e) => (e as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(44)
    }
  })
})

test.describe('empty states are dotted', () => {
  const dotted = (page: Page, text: string) => page.locator('div.border-dashed', { hasText: text }).first()
  // the blank ticket: its stub ends in a dashed tear line
  const ticket = (page: Page, text: string) => page.locator('div:has(> p)', { hasText: text }).locator('> span').first()
  test('days, stamps, home and manage trips', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1')
    for (const p of ['morning', 'afternoon', 'evening']) await expect(page.getByTestId(`slot-hint-${p}`)).toBeVisible()
    await page.goto('/#/trip/t1/stamps')
    await expect(ticket(page, 'Nothing to stamp yet')).toHaveCSS('border-right-style', 'dashed')
    await page.goto('/#/')
    await expect(ticket(page, 'You don’t have booklets yet.')).toHaveCSS('border-right-style', 'dashed')
    await page.goto('/#/settings/trips')
    await expect(dotted(page, 'No concluded trips yet.')).toHaveCSS('border-top-style', 'dashed')
  })
})

test.describe('umbrella logo and favicon', () => {
  test('the favicon and logo keep the brand colors whatever trip is next', async ({ page }) => {
    await seed(page, [trip('t1', { start: plus(2), end: plus(4), colorIndex: 3 })])
    await page.goto('/#/')
    await expect(page.locator('link[rel="icon"][data-brand]')).toHaveCount(0) // no dynamic favicon
    for (const href of await page.locator('link[rel="icon"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')))) expect(href).toMatch(/^\.\/icons\/favicon/)
    await page.goto('/#/splash')
    await expect(page.getByTestId('app-logo')).toHaveAttribute('data-color', '#2b241d')
    await expect(page.getByTestId('app-logo').locator('path')).toHaveAttribute('fill', '#2b241d')
  })
  test('with no trips it is the same brand brown', async ({ page }) => {
    await seed(page, [])
    await page.goto('/#/splash')
    await expect(page.getByTestId('app-logo')).toHaveAttribute('data-color', '#2b241d')
  })
})

test.describe('day chips and tickets', () => {
  test('planner day dial: selected is brown, idle is beige', async ({ page }) => {
    await seed(page, [trip('t1', { colorIndex: 3 })])
    await page.goto('/#/trip/t1/planner')
    const selected = page.locator('[role=option][aria-selected="true"][data-drop-date] > span').first() // the tile inside the dial option
    const idle = page.locator('[role=option][aria-selected="false"][data-drop-date] > span').first()
    await expect(selected).toHaveCSS('background-color', 'rgb(51, 48, 46)')
    await expect(idle).toHaveCSS('background-color', 'rgb(227, 221, 213)')
  })
  test('the ticket stub is filled with the trip color and carries the code and the dates', async ({ page }) => {
    await seed(page, [trip('t1', { colorIndex: 3, start: '2030-01-03', end: '2030-01-05' })])
    await page.goto('/#/trip/t1')
    const edit = page.getByRole('button', { name: 'Edit trip' })
    const stub = edit.locator('span[style*="background"]').first()
    await expect(stub).toHaveCSS('background-color', 'rgb(42, 77, 143)') // #2a4d8f
    await expect(stub).toContainText('PAR')
    await expect(edit).toContainText('3–5 Jan 2030') // the slim phone strip keeps the dates beside the stub
  })
  test('a selected chip springs in with the pop animation', async ({ page }) => {
    await useDrawerLayout(page) // the Ideas chip is the phone layout; the day dial moves by its own motion
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1/planner')
    const chip = page.getByRole('button', { name: /^Ideas, \d+ saved/ })
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(await chip.evaluate((el) => getComputedStyle(el).animationName)).toBe('pop')
  })
})
