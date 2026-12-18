import { expect, test, type Page } from '@playwright/test'

// Figma: desktop/trip view, desktop/planner and desktop/stamps (two-pane). From 1024px wide each trip tab shows a second pane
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

test.describe('wide screens: two panes', () => {
  test.beforeEach(({ page }) => { test.skip(!page.viewportSize() || page.viewportSize()!.width < 1024, 'wide screens only') })

  test('Today: the to-dos sit beside the day, the dock stays under the day', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const activity = (await page.getByRole('button', { name: /Coffee in Le Marais/ }).boundingBox())!
    const todos = (await page.getByRole('heading', { name: 'To-do' }).boundingBox())!
    expect(todos.x).toBeGreaterThan(activity.x + activity.width) // right pane, not below
    expect(Math.abs(todos.y - activity.y)).toBeLessThan(400)
    const dock = (await page.getByRole('navigation', { name: 'Trip navigation' }).boundingBox())!
    expect(dock.x + dock.width).toBeLessThan(todos.x) // the dock does not span the right pane
  })

  test('Planner: ideas are a permanent pane (no chip, no drawer); adding and dragging work from it', async ({ page, browserName }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByRole('region', { name: 'Ideas' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Ideas, \d+ saved$/ })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Idea drawer' })).toHaveCount(0)

    await page.getByLabel('New idea').fill('Seine river cruise')
    await page.getByRole('button', { name: 'Add idea' }).click()
    await expect.poll(async () => (await stored(page)).ideas.length).toBe(2)
    await expect(page.getByLabel('New idea')).toBeFocused()

    test.skip(browserName !== 'chromium', 'mouse drag only on desktop chromium')
    const card = page.getByRole('button', { name: /Louvre highlights/ })
    const chip = page.locator(`[data-drop-date="${plus(2)}"]`)
    const c = (await card.boundingBox())!, d = (await chip.boundingBox())!
    await page.mouse.move(c.x + 20, c.y + 20)
    await page.mouse.down()
    await page.mouse.move(c.x - 40, c.y + 40, { steps: 4 })
    await expect(page.getByRole('region', { name: 'Ideas' })).toBeVisible() // the pane stays put while dragging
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

  test('Planner: "Add ideas" on Today lands in the ideas field', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: 'Add ideas to the idea drawer' }).click()
    await expect(page.getByLabel('New idea')).toBeFocused()
  })

  test('Stamps: conclude sits beside the progress and the days share one panel in columns', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    const progress = (await page.getByRole('progressbar').boundingBox())!
    const conclude = (await page.getByRole('button', { name: 'Conclude trip' }).boundingBox())!
    expect(conclude.x).toBeGreaterThan(progress.x + progress.width)
    expect(Math.abs(conclude.y - progress.y)).toBeLessThan(120)
    const xs = new Set<number>()
    for (const title of ['Coffee in Le Marais', 'Musée Picasso', 'Sainte-Chapelle']) xs.add(Math.round((await page.getByText(title).first().boundingBox())!.x))
    expect(xs.size).toBe(3) // three days, three columns
  })
})
