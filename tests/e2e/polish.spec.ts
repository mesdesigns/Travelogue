import { expect, test, type Page } from '@playwright/test'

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
  test('a sentence becomes a tagged idea that remembers its time and plans into the evening', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1/planner')
    await page.getByRole('button', { name: 'Open idea drawer' }).click()
    const drawer = page.getByRole('region', { name: 'Idea drawer' })
    await drawer.getByLabel('New idea').fill('Go to "Musée d’Orsay" at 17:30')
    await expect(drawer.getByTestId('idea-preview')).toHaveText('Adds: Musée d’Orsay · Sights & culture · Evening 17:30')
    await expect(drawer.getByRole('radio', { name: 'Sights & culture' })).toHaveAttribute('aria-checked', 'true')
    await drawer.getByRole('button', { name: 'Add idea' }).click()
    expect((await stored(page)).ideas[0]).toMatchObject({ title: 'Musée d’Orsay', category: 'culture', time: '17:30' })
    await expect(drawer.getByRole('button', { name: /Musée d’Orsay/ })).toContainText('17:30 · Sights & culture')

    // planning it keeps the time, so it lands in the evening
    await drawer.getByRole('button', { name: /Musée d’Orsay/ }).click()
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
    await page.getByRole('button', { name: 'Open idea drawer' }).click()
    const drawer = page.getByRole('region', { name: 'Idea drawer' })
    await drawer.getByLabel('New idea').fill('Louvre')
    await expect(drawer.getByTestId('idea-preview')).toHaveCount(0)
    await drawer.getByRole('button', { name: 'Add idea' }).click()
    await drawer.getByLabel('New idea').fill('Dinner at 8:30pm')
    await expect(drawer.getByRole('radio', { name: 'Food & drink' })).toHaveAttribute('aria-checked', 'true')
    await drawer.getByRole('radio', { name: 'Nightlife & events' }).click()
    await drawer.getByRole('button', { name: 'Add idea' }).click()
    const ideas = (await stored(page)).ideas
    expect(ideas[0]).toMatchObject({ title: 'Louvre', category: 'other' })
    expect(ideas[0].time).toBeUndefined()
    expect(ideas[1]).toMatchObject({ title: 'Dinner', category: 'nightlife', time: '20:30' })
  })

  test('the tag list is the merged set', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1/planner')
    await page.getByRole('button', { name: 'Open idea drawer' }).click()
    const labels = await page.getByRole('region', { name: 'Idea drawer' }).getByRole('radio').allInnerTexts()
    expect(labels.map((l) => l.trim())).toEqual(['Food & drink', 'Sights & culture', 'Nature & outdoors', 'Activity & sports', 'Shopping', 'Nightlife & events', 'Getting around', 'Other'])
  })
})

test.describe('time picker', () => {
  test('part of the day first, exact time optional', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1')
    await page.getByRole('navigation', { name: 'Trip navigation' }).getByRole('button', { name: 'Add activity' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add activity' })
    await dialog.getByLabel('What are you doing?').fill('Boat trip')
    await dialog.getByRole('button', { name: 'Afternoon' }).click()
    await expect(dialog.getByRole('spinbutton', { name: 'Hour' })).toHaveAttribute('aria-valuetext', '14:00')
    for (let i = 0; i < 4; i++) await dialog.getByRole('button', { name: 'Hour earlier' }).click()
    for (let i = 0; i < 9; i++) await dialog.getByRole('button', { name: 'Minutes later' }).click()
    await expect(dialog.getByRole('spinbutton', { name: 'Hour' })).toHaveAttribute('aria-valuetext', '10:45')
    await expect(dialog.getByRole('button', { name: 'Morning' })).toHaveAttribute('aria-pressed', 'true')
    await dialog.getByRole('button', { name: 'Add to plan' }).click()
    expect((await stored(page)).activities[0]).toMatchObject({ title: 'Boat trip', time: '10:45' })
  })

  test('every control is at least 44px tall', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/#/trip/t1')
    await page.getByRole('navigation', { name: 'Trip navigation' }).getByRole('button', { name: 'Add activity' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add activity' })
    await expect(dialog.getByRole('button', { name: 'Evening' })).toBeVisible()
    for (const l of [dialog.getByRole('button', { name: 'No time' }), dialog.getByRole('button', { name: 'Evening' }), dialog.getByRole('button', { name: 'Hour later' })]) {
      const box = await l.boundingBox()
      expect(box!.height).toBeGreaterThanOrEqual(44)
    }
  })
})

test.describe('empty states are dotted', () => {
  const dotted = (page: Page, text: string) => page.locator('div.border-dashed', { hasText: text }).first()
  test('today, planner, stamps, home and manage trips', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1')
    await expect(dotted(page, 'Nothing planned for this day')).toHaveCSS('border-top-style', 'dashed')
    await page.goto('/#/trip/t1/planner')
    await expect(dotted(page, 'Nothing planned for this day yet.')).toHaveCSS('border-top-style', 'dashed')
    await page.goto('/#/trip/t1/stamps')
    await expect(dotted(page, 'Nothing to stamp yet')).toHaveCSS('border-top-style', 'dashed')
    await page.goto('/#/')
    await expect(dotted(page, 'You don’t have booklets yet.')).toHaveCSS('border-top-style', 'dashed')
    await page.goto('/#/settings/trips')
    await expect(dotted(page, 'No concluded trips yet.')).toHaveCSS('border-top-style', 'dashed')
  })
})

test.describe('umbrella logo and favicon', () => {
  test('the favicon wears the colour of the soonest trip', async ({ page }) => {
    await seed(page, [trip('t1', { start: plus(10), end: plus(12), colorIndex: 3 }), trip('t2', { start: plus(2), end: plus(4), colorIndex: 5 }), trip('t3', { start: plus(-9), end: plus(-7), colorIndex: 1 })])
    await page.goto('/#/')
    const href = () => page.locator('link[rel="icon"][data-brand]').getAttribute('href')
    await expect.poll(async () => decodeURIComponent((await href()) ?? '')).toContain('#613f26') // colour 5, the soonest upcoming trip
    expect(decodeURIComponent((await href())!)).toContain('M25.2,15.9c-.4-5.1') // the umbrella
  })
  test('the splash logo uses the same colour, and the default when there is no trip', async ({ page }) => {
    await seed(page, [trip('t1', { start: plus(2), end: plus(4), colorIndex: 3 })])
    await page.goto('/#/splash')
    await expect(page.getByTestId('app-logo')).toHaveAttribute('data-color', '#2a4d8f')
  })
  test('the favicon carries its own tile and a light and dark variant, so any tab bar works', async ({ page }) => {
    await seed(page, [trip('t1', { start: plus(2), end: plus(4), colorIndex: 7 })]) // pale pink: must be darkened on the light tile
    await page.goto('/#/')
    const svg = decodeURIComponent((await page.locator('link[rel=icon][data-brand]').getAttribute('href'))!)
    expect(svg).toContain('<rect')
    expect(svg).toContain('prefers-color-scheme:dark')
    expect(svg).toMatch(/\.t\{fill:#f2efe9\}\.m\{fill:#(?!d17aac)[0-9a-f]{6}\}/) // the light-tile variant was darkened to stay readable
    expect(svg).toMatch(/dark\)\{\.t\{fill:#2b241d\}\.m\{fill:#d17aac\}/) // pink already reads on the dark tile
    const logoFill = await (async () => { await page.goto('/#/splash'); return page.getByTestId('app-logo').locator('path').getAttribute('fill') })()
    expect(logoFill).not.toBe('#d17aac')
  })
  test('with no trips it is the default dark brown', async ({ page }) => {
    await seed(page, [])
    await page.goto('/#/splash')
    await expect(page.getByTestId('app-logo')).toHaveAttribute('data-color', '#2b241d')
  })
})

test.describe('day chips and tickets', () => {
  test('planner day chips: selected is brown, idle is beige', async ({ page }) => {
    await seed(page, [trip('t1', { colorIndex: 3 })])
    await page.goto('/#/trip/t1/planner')
    const selected = page.locator('button[aria-pressed="true"][data-drop-date]').first()
    const idle = page.locator('button[aria-pressed="false"][data-drop-date]').first()
    await expect(selected).toHaveCSS('background-color', 'rgb(51, 48, 46)')
    await expect(idle).toHaveCSS('background-color', 'rgb(227, 221, 213)')
  })
  test('the ticket stub is filled with the trip colour and carries the code and the dates', async ({ page }) => {
    await seed(page, [trip('t1', { colorIndex: 3, start: '2030-01-03', end: '2030-01-05' })])
    await page.goto('/#/trip/t1')
    const stub = page.getByRole('button', { name: 'Edit trip' }).locator('span[style*="background"]').first()
    await expect(stub).toHaveCSS('background-color', 'rgb(42, 77, 143)') // #2a4d8f
    await expect(stub).toContainText('PAR')
    await expect(stub).toContainText('3–5 Jan 2030')
  })
  test('a selected chip springs in with the pop animation', async ({ page }) => {
    await seed(page, [trip('t1')])
    await page.goto('/#/trip/t1/planner')
    const chip = page.locator('button[aria-pressed="true"][data-drop-date]').first()
    expect(await chip.evaluate((el) => getComputedStyle(el).animationName)).toBe('pop')
  })
})
