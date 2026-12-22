import { expect, test, type Page } from '@playwright/test'

// Days on the desktop layout: the trip cover from Home in the right rail, the ideas panel, and a drag that glides.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const TRIP = {
  id: 't1', destination: 'Paris', code: 'PAR', start: plus(0), end: plus(4), colorIndex: 0, createdAt: 1, accommodationLink: 'https://booking.com/hotel/paris',
  activities: [{ id: 'a1', title: 'Coffee in Le Marais', date: plus(0), time: '09:00', category: 'food', done: false }],
  ideas: [{ id: 'i1', title: 'Louvre highlights', category: 'culture' }, { id: 'i2', title: 'Seine walk', category: 'nature' }], todos: [],
}
async function seed(page: Page) {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if (!localStorage.getItem('travelogue-v2-trips')) localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, TRIP)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])

test.describe('Days on desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  test.beforeEach(({}, info) => { test.skip(!/desktop/.test(info.project.name), 'mouse devices only') })

  test('the right rail shows the trip cover from Home, with the accommodation link as a full-width row under it', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const cover = page.getByTestId('trip-cover')
    await expect(cover).toContainText('PAR')
    await expect(cover).toContainText('Paris')
    await expect(page.getByTestId('trip-strip')).toHaveCount(0) // the slim strip is for phones and tablets
    const link = page.getByTestId('accommodation-link')
    const a = (await link.boundingBox())!, c = (await cover.boundingBox())!
    expect(Math.abs(a.width - c.width)).toBeLessThan(2) // same width as the cover
    expect(a.y).toBeGreaterThan(c.y + c.height - 4) // under the cover
    await cover.click()
    await expect(page.getByRole('dialog')).toBeVisible() // the cover opens trip editing
  })

  test('the ideas drawer is hidden by default; Edit plan brings it up as a big sheet on the bottom edge; closing it with Esc or its button ends edit mode', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const panel = page.getByTestId('ideas-panel'), view = page.getByTestId('days-view')
    await expect(view).toHaveAttribute('data-mode', 'view') // the days view is the default
    await expect(panel).toHaveCount(0) // no drawer until Edit plan

    await page.getByTestId('toggle-edit').click()
    await expect(panel).toBeVisible()
    await expect(page.getByLabel('What do you want to do?')).toBeFocused() // field ready
    await expect(page.getByTestId('ideas-count')).toHaveText('2')
    const vh = page.viewportSize()!.height
    await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(250) // a big sheet, not a small card
    const p = (await panel.boundingBox())!
    expect(p.y + p.height).toBeGreaterThan(vh - 2) // sits on the bottom edge
    expect(p.width).toBeGreaterThan(600) // spans the content column, not a narrow side rail
    await expect(panel.getByRole('button', { name: /Louvre highlights/ })).toBeVisible()
    await expect(panel.getByRole('button', { name: /Seine walk/ })).toBeVisible()
    await expect(page.getByTestId('ideas-drop-hint')).toHaveCSS('opacity', '0')

    await page.keyboard.press('Escape') // Esc closes the drawer and with it edit mode
    await expect(panel).toHaveCount(0)
    await expect(view).toHaveAttribute('data-mode', 'view')
    await expect(page.getByTestId('toggle-edit')).toBeFocused()

    await page.getByTestId('toggle-edit').click() // Edit plan again: the drawer comes back
    await expect(panel).toBeVisible()
    await panel.getByTestId('ideas-close').click()
    await expect(panel).toHaveCount(0)
    await expect(view).toHaveAttribute('data-mode', 'view')
  })

  test('dragging the drawer bar down closes it and ends edit mode; a short pull springs back; the page keeps room so nothing hides behind it', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'mouse drag only on desktop chromium')
    await seed(page)
    await page.goto('/#/trip/t1?edit=1')
    const panel = page.getByTestId('ideas-panel'), bar = page.getByTestId('ideas-bar'), view = page.getByTestId('days-view')
    await expect(panel).toBeVisible()
    await expect.poll(async () => { const q = (await panel.boundingBox())!; const r = (await page.getByTestId('ideas-bar').boundingBox())!; return Math.round(q.y + q.height - page.viewportSize()!.height) + Math.round(r.y - q.y) }).toBe(0) // the slide-in has finished
    // the last element of the page can be scrolled clear of the drawer
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const done = page.getByTestId('toggle-edit')
    await expect.poll(async () => (await done.boundingBox())!.y + (await done.boundingBox())!.height).toBeLessThanOrEqual((await panel.boundingBox())!.y)
    const b = (await bar.boundingBox())!, x = b.x + b.width / 2, top0 = b.y
    // a short pull follows the pointer and springs back
    await page.mouse.move(x, b.y + 36); await page.mouse.down(); await page.mouse.move(x, b.y + 60, { steps: 4 })
    expect((await bar.boundingBox())!.y).toBeGreaterThan(top0 + 10)
    await page.mouse.up()
    await expect(panel).toBeVisible()
    await expect(view).toHaveAttribute('data-mode', 'edit')
    // a long pull closes it
    const c = (await bar.boundingBox())!
    await page.mouse.move(x, c.y + 36); await page.mouse.down(); await page.mouse.move(x, c.y + 200, { steps: 8 }); await page.mouse.up()
    await expect(panel).toHaveCount(0)
    await expect(view).toHaveAttribute('data-mode', 'view')
  })

  test('dragging: the ghost moves by transform, catches up with the pointer, says what a drop does, and fades when dropped', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'mouse drag only on desktop chromium')
    await seed(page)
    await page.goto('/#/trip/t1?edit=1')
    const pill = page.getByRole('button', { name: /Coffee in Le Marais/ })
    const panel = page.getByTestId('ideas-panel')
    await expect.poll(async () => { const q = (await panel.boundingBox())!; const r = (await page.getByTestId('ideas-bar').boundingBox())!; return Math.round(q.y + q.height - page.viewportSize()!.height) + Math.round(r.y - q.y) }).toBe(0) // the slide-in has finished
    const p = (await pill.boundingBox())!, pane = (await panel.boundingBox())!
    await page.mouse.move(p.x + 40, p.y + 20)
    await page.mouse.down()
    await page.mouse.move(p.x + 80, p.y + 10, { steps: 3 })
    const ghost = page.locator('.drag-ghost')
    await expect(ghost).toBeVisible()
    expect(await ghost.evaluate((el) => [getComputedStyle(el).left, getComputedStyle(el).top])).toEqual(['0px', '0px']) // placed by transform, not by left/top
    // a single big jump: the ghost glides there instead of snapping, and has arrived shortly after
    const tx = pane.x + pane.width / 2, ty = pane.y + 40
    await page.mouse.move(tx, ty, { steps: 1 })
    await expect(page.getByTestId('ideas-drop-hint')).toHaveCSS('opacity', '1') // right above the panel it says what a drop does
    // (the ghost keeps the grab point under the pointer: grabbed 40px from the left and 20px from the top of the row; it leans a few degrees while moving)
    await expect.poll(async () => { const g = (await ghost.boundingBox())!; return Math.abs(g.x - (tx - 40)) + Math.abs(g.y - (ty - 20)) }, { timeout: 1500 }).toBeLessThan(30)
    await page.mouse.up()
    await expect(ghost).toHaveCount(0, { timeout: 1000 }) // faded out after the drop
    const t = await stored(page)
    expect(t.ideas.map((i: { title: string }) => i.title)).toContain('Coffee in Le Marais')
  })
})
