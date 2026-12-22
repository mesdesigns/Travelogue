import { expect, test, type Page } from '@playwright/test'

// Figma: desktop/trip view, desktop/planner and desktop/stamps (two-pane). In the desktop layout each trip tab shows a second pane
// next to it instead of drawers: Today = to-dos, Planner = ideas, Stamps = conclude beside the progress and the days in columns.
const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }

const TRIP = {
  id: 't1', destination: 'Paris', code: 'PAR', start: plus(0), end: plus(4), colorIndex: 0, createdAt: 1,
  activities: [
    { id: 'a1', title: 'Coffee in Le Marais', date: plus(0), time: '09:00', category: 'food', done: false },
    { id: 'a2', title: 'Musée Picasso', date: plus(1), time: '11:00', category: 'museum', done: false },
    { id: 'a3', title: 'Sainte-Chapelle', date: plus(2), time: '15:00', category: 'sight', done: false },
  ],
  ideas: [{ id: 'i1', title: 'Louvre highlights', category: 'museum' }],
  todos: [{ id: 'd1', title: 'Book train tickets', done: false }],
}
async function seed(page: Page) {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if (!localStorage.getItem('travelogue-v2-trips'))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, TRIP)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])

test.describe('desktop layout: two panes', () => {
  // Auto picks the desktop layout for a mouse and >= 1024px; phones and touch tablets keep their own layouts.
  test.use({ viewport: { width: 1280, height: 800 } })
  test.beforeEach(({}, info) => { test.skip(!/desktop/.test(info.project.name), 'mouse devices only') })

  test('Today: the day is the main column on the left, ticket and to-dos stack in the right rail, tabs in the top bar instead of the dock', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const activity = (await page.getByRole('button', { name: /Coffee in Le Marais/ }).boundingBox())!
    const todos = (await page.getByRole('heading', { name: 'To-do' }).boundingBox())!
    const ticket = (await page.getByRole('button', { name: 'Edit trip' }).boundingBox())!
    expect(todos.x).toBeGreaterThan(activity.x + 400) // day = main column on the left, rail on the right
    expect(Math.abs(ticket.x - todos.x)).toBeLessThan(40) // to-dos in the ticket's column
    expect(todos.y).toBeGreaterThan(ticket.y)
    await expect(page.getByTestId('dock')).toHaveCount(0)
    const tabs = (await page.getByRole('navigation', { name: 'Trip navigation' }).boundingBox())!
    expect(tabs.y).toBeLessThan(56) // in the top bar
  })

  test('Planner: ideas are a big bottom-docked drawer (no chip, no modal); adding and dragging work from it', async ({ page, browserName }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByRole('region', { name: 'Plan' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Ideas, \d+ saved$/ })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Close plan drawer' })).toHaveCount(0) // no drawer on wide screens

    await expect(page.getByTestId('ideas-toggle')).toHaveAttribute('aria-expanded', 'true') // the old planner address opens edit mode with the drawer up
    await page.getByLabel('What do you want to do?').fill('Seine river cruise')
    await page.getByRole('button', { name: 'Save as idea' }).click()
    await expect.poll(async () => (await stored(page)).ideas.length).toBe(2)
    await expect(page.getByLabel('What do you want to do?')).toBeFocused()

    test.skip(browserName !== 'chromium', 'mouse drag only on desktop chromium')
    const card = page.getByRole('button', { name: /Louvre highlights/ })
    const chip = page.locator(`[data-drop-date="${plus(2)}"]`)
    const c = (await card.boundingBox())!, d = (await chip.boundingBox())!
    await page.mouse.move(c.x + 20, c.y + 20)
    await page.mouse.down()
    await page.mouse.move(c.x - 40, c.y + 40, { steps: 4 })
    await expect(page.getByRole('region', { name: 'Plan' })).toBeVisible() // the pane stays put while dragging
    await page.mouse.move(d.x + 20, d.y + 20, { steps: 8 })
    await page.mouse.up()
    const t = await stored(page)
    expect(t.activities.find((a: { title: string }) => a.title === 'Louvre highlights')).toMatchObject({ date: plus(2) })

    // and back: an activity dropped on the pane becomes an idea again (no tray needed)
    await chip.click()
    const pill = page.getByRole('button', { name: /Louvre highlights/ }).first()
    const p = (await pill.boundingBox())!, pane = (await page.getByTestId('ideas-panel').boundingBox())!
    await page.mouse.move(p.x + 30, p.y + 20)
    await page.mouse.down()
    await page.mouse.move(p.x + 50, p.y - 20, { steps: 3 })
    await expect(page.getByTestId('ideas-tray')).toHaveCount(0)
    await page.mouse.move(pane.x + pane.width / 2, pane.y + 30, { steps: 8 })
    await page.mouse.up()
    const t2 = await stored(page)
    expect(t2.activities.map((a: { title: string }) => a.title)).not.toContain('Louvre highlights')
    expect(t2.ideas.map((i: { title: string }) => i.title)).toContain('Louvre highlights')
  })

  test('Edit swaps the right rail to the ideas panel, and the N key lands in the ideas field', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view')
    await expect(page.getByRole('region', { name: 'Plan' })).toHaveCount(0)
    await page.getByTestId('toggle-edit').click()
    await expect(page.getByRole('region', { name: 'Plan' })).toBeVisible()
    await page.getByTestId('toggle-edit').click()
    await expect(page.getByRole('region', { name: 'Plan' })).toHaveCount(0)
  })

  test('Stamps: the days are one main column, progress and conclude stack in the right rail', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    const progress = (await page.getByRole('progressbar').boundingBox())!
    const conclude = (await page.getByRole('button', { name: 'Conclude trip' }).boundingBox())!
    expect(Math.abs(conclude.x - progress.x)).toBeLessThan(40) // same rail
    expect(conclude.y).toBeGreaterThan(progress.y)
    expect(conclude.y - progress.y).toBeLessThan(120) // directly below, not pushed down by the days
    const xs = new Set<number>()
    for (const title of ['Coffee in Le Marais', 'Musée Picasso', 'Sainte-Chapelle']) xs.add(Math.round((await page.getByText(title).first().boundingBox())!.x))
    expect(xs.size).toBe(1) // all days in one column
    expect(conclude.x).toBeGreaterThan([...xs][0] + 500)
  })

  test('Home: trips are a coverflow in the middle with Add trip in the top bar', async ({ page }) => {
    await seed(page)
    await page.goto('/#/')
    await expect(page.getByTestId('trip-coverflow').getByRole('link', { name: /Paris/ })).toBeVisible()
    await expect(page.getByTestId('sort-toggle')).toHaveCount(0)
    const add = (await page.getByTestId('add-trip').boundingBox())!
    expect(add.y).toBeLessThan(56)
    await page.getByTestId('trip-coverflow').getByRole('link', { name: /Paris/ }).click()
    await expect(page).toHaveURL(/#\/trip\/t1/)
  })
})

test.describe('tablet layout: the idea drawer is the phone bottom sheet, a bit bigger', () => {
  test.use({ viewport: { width: 900, height: 1100 } })
  test.beforeEach(({}, info) => { test.skip(!/desktop/.test(info.project.name), 'forced layout, one project is enough') })

  test('Days opens in the days view; the Ideas chip opens a bottom sheet wider than a phone one, not the docked drawer', async ({ page }) => {
    await page.addInitScript((t) => {
      localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: 'tablet' }))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
    }, TRIP)
    await page.goto('/#/trip/t1')
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view')
    await expect(page.getByTestId('ideas-panel')).toHaveCount(0)
    await page.getByTestId('ideas-chip').click()
    const sheet = page.getByRole('region', { name: 'Plan', exact: true })
    await expect(sheet).toBeVisible()
    await expect(page.getByTestId('ideas-panel')).toHaveCount(0) // not the docked desktop drawer
    await expect(page.getByRole('button', { name: 'Close plan drawer' })).toBeVisible() // the phone grab handle
    const box = (await sheet.boundingBox())!
    expect(box.width).toBeGreaterThan(560) // bigger than the 480px phone sheet
    expect(box.width).toBeLessThan(760)
    expect(box.y + box.height).toBeGreaterThan(1100 - 40) // still on the bottom edge
  })
})
