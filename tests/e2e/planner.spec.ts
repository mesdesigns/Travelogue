import { expect, test, type Page } from '@playwright/test'
import { openIdeas } from '../helpers/dock'
import { useDrawerLayout } from '../helpers/viewport'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }

type Act = { id: string; title: string; date: string; time?: string; category: string; done: boolean }
function makeTrip(over: { activities?: Act[]; ideas?: { id: string; title: string; category: string }[]; todos?: unknown[]; start?: string; end?: string } = {}) {
  return {
    id: 't1', destination: 'Paris', code: 'PAR', start: over.start ?? plus(0), end: over.end ?? plus(4), colorIndex: 0,
    activities: over.activities ?? [], ideas: over.ideas ?? [], todos: over.todos ?? [], createdAt: 1,
  }
}
async function seed(page: Page, trip: ReturnType<typeof makeTrip>) {
  await page.addInitScript((t) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
  }, trip)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])

test.describe('planner', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // the drawer layout is for narrow windows; wide-layout.spec.ts covers the panes
  test('shows the day dial, periods and activities', async ({ page }) => {
    await seed(page, makeTrip({ activities: [
      { id: 'a1', title: 'Coffee in Le Marais', date: plus(0), time: '09:00', category: 'food', done: false },
      { id: 'a2', title: 'Sainte-Chapelle', date: plus(0), time: '15:00', category: 'sight', done: false },
      { id: 'a3', title: 'Dinner', date: plus(0), time: '19:30', category: 'food', done: false },
    ] }))
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'edit')
    await expect(page.getByRole('button', { name: /^Ideas, 0 saved/ })).toBeVisible()
    for (const p of ['Morning', 'Afternoon', 'Evening']) await expect(page.getByRole('heading', { name: p })).toBeVisible()
    await expect(page.getByText('Coffee in Le Marais')).toBeVisible()
    await expect(page.getByText('9:00')).toBeVisible()
  })

  test('every layout has the arching dial, no old day chips', async ({ page }) => {
    await seed(page, makeTrip())
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByTestId('day-dial')).toBeVisible()
    await expect(page.locator('button[data-drop-date]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Ideas, 0 saved/ })).toBeVisible() // the Ideas chip stays on phones
  })

  test('selecting another day shows an empty state', async ({ page }) => {
    await seed(page, makeTrip())
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByText('Nothing planned for this day yet.')).toBeVisible()
    await page.getByTestId('day-dial').locator('[role=option]').nth(1).click() // the arching dial is the day picker
    await expect(page.getByText('Nothing planned for this day yet.')).toBeVisible()
  })

  test('edit mode can add an activity too, and says where ideas go', async ({ page }) => {
    await seed(page, makeTrip())
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'edit')
    await expect(page.getByRole('button', { name: 'Add activity' })).toBeVisible()
    await expect(page.getByText('Drag an idea here from your ideas.')).toBeVisible()
    await page.getByRole('button', { name: 'Add activity' }).click()
    await page.getByRole('dialog', { name: 'Add activity' }).getByLabel('What are you doing?').fill('Late snack')
    await page.getByRole('dialog', { name: 'Add activity' }).getByRole('button', { name: 'Add to plan' }).click()
    expect((await stored(page)).activities[0]).toMatchObject({ title: 'Late snack', date: plus(0) })
  })

  test('edit and delete an activity with undo, persisted across reload', async ({ page }) => {
    await seed(page, makeTrip({ activities: [{ id: 'a1', title: 'Louvre', date: plus(0), time: '14:30', category: 'museum', done: false }] }))
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByRole('heading', { name: 'Afternoon' })).toBeVisible()

    // edit: move to another day and to the evening through the sheet (keyboard-accessible alternative to dragging)
    await page.getByRole('button', { name: /Louvre/ }).click()
    const edit = page.getByRole('dialog', { name: 'Edit activity' })
    await edit.getByRole('button', { name: new RegExp(`${new Date(plus(2).replace(/-/g, '/')).toLocaleDateString('en', { weekday: 'long' })}`) }).click()
    await edit.getByRole('button', { name: 'Evening' }).click()
    await edit.getByRole('button', { name: 'Save' }).click()
    let t = await stored(page)
    expect(t.activities[0]).toMatchObject({ date: plus(2), time: '19:00', category: 'culture' }) // the old "museum" tag is saved as the merged one
    await page.reload()
    await page.getByTestId('day-dial').locator(`[data-day="${plus(2)}"]`).click()
    await expect(page.getByText('Louvre')).toBeVisible()

    // delete + undo
    await page.getByRole('button', { name: /Louvre/ }).click()
    await page.getByRole('button', { name: 'Delete activity' }).click()
    await expect(page.getByRole('status')).toContainText('“Louvre” deleted')
    expect((await stored(page)).activities).toHaveLength(0)
    await page.getByRole('button', { name: 'Undo' }).click()
    t = await stored(page)
    expect(t.activities[0]).toMatchObject({ title: 'Louvre', time: '19:00' })
  })

  test('ideas drawer: add idea, plan it through the sheet, delete with undo', async ({ page }) => {
    await seed(page, makeTrip())
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const drawer = page.getByRole('region', { name: 'Idea drawer' })
    await expect(drawer.getByText('Hold and drag to plan')).toBeVisible()
    await drawer.getByLabel('New idea').fill('Seine river cruise')
    await drawer.getByRole('radio', { name: 'Events' }).click()
    await drawer.getByRole('button', { name: 'Add idea' }).click()
    await expect(drawer.getByRole('button', { name: /Seine river cruise/ })).toBeVisible()
    expect((await stored(page)).ideas[0]).toMatchObject({ title: 'Seine river cruise', category: 'events' })
    await page.reload()
    await openIdeas(page)
    await page.getByRole('button', { name: /Seine river cruise/ }).click()
    await page.getByRole('dialog', { name: 'Plan this idea' }).getByRole('button', { name: 'Plan it' }).click()
    let t = await stored(page)
    expect(t.ideas).toHaveLength(0)
    expect(t.activities[0]).toMatchObject({ title: 'Seine river cruise', category: 'events', date: plus(0) })
    await expect(page.getByRole('status')).toContainText('Planned on')
  })

  test('mouse drag: idea onto a day chip schedules it, activity onto Ideas chip returns it', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile || browserName !== 'chromium', 'mouse drag only on desktop chromium')
    await seed(page, makeTrip({ ideas: [{ id: 'i1', title: 'Louvre highlights', category: 'museum' }] }))
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const card = page.getByRole('button', { name: /Louvre highlights/ })
    const chip = page.locator(`[data-drop-date="${plus(2)}"]`)
    const c = (await card.boundingBox())!, d = (await chip.boundingBox())!
    const drawerBox = page.getByRole('region', { name: 'Idea drawer' })
    const fullHeight = (await drawerBox.boundingBox())!.height
    await page.mouse.move(c.x + 20, c.y + 20)
    await page.mouse.down()
    await page.mouse.move(c.x + 40, c.y - 40, { steps: 4 })
    await expect(drawerBox).toHaveCSS('opacity', '0.5') // drawer dims while dragging
    await expect.poll(async () => (await drawerBox.boundingBox())!.height).toBeLessThan(fullHeight - 60) // and shrinks to a strip
    await page.mouse.move(d.x + 20, d.y + 20, { steps: 8 })
    await page.mouse.up()
    const t = await stored(page)
    expect(t.ideas).toHaveLength(0)
    expect(t.activities[0]).toMatchObject({ title: 'Louvre highlights', date: plus(2) })

    // and back: select that day, drag the activity onto the Ideas chip
    await chip.click()
    // tapping the day chip is an outside tap and slides the drawer away by itself
    await expect(page.getByRole('region', { name: 'Idea drawer' })).toHaveCount(0)
    const pill = page.getByRole('button', { name: /Louvre highlights/ })
    const p = (await pill.boundingBox())!, ideasChip = (await page.getByRole('button', { name: /^Ideas, / }).boundingBox())!
    await page.mouse.move(p.x + 30, p.y + 20)
    await page.mouse.down()
    await page.mouse.move(p.x + 50, p.y - 20, { steps: 3 })
    await page.mouse.move(ideasChip.x + 20, ideasChip.y + 20, { steps: 8 })
    await page.mouse.up()
    const t2 = await stored(page)
    expect(t2.activities).toHaveLength(0)
    expect(t2.ideas[0].title).toBe('Louvre highlights')
  })

  test('touch drag (CDP): press and hold an idea, drop onto a day chip', async ({ page, browserName, context }) => {
    test.skip(browserName !== 'chromium', 'CDP touch events need chromium')
    await seed(page, makeTrip({ ideas: [{ id: 'i1', title: 'Louvre highlights', category: 'museum' }], activities: [
      { id: 'a1', title: 'Dinner', date: plus(0), time: '19:30', category: 'food', done: false },
    ] }))
    await page.setViewportSize({ width: 390, height: 780 })
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const cdp = await context.newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x!, y: y!, id: 1 }] })
    const card = (await page.getByRole('button', { name: /Louvre highlights/ }).boundingBox())!
    const chip = (await page.locator(`[data-drop-date="${plus(1)}"]`).boundingBox())!
    const sx = card.x + 30, sy = card.y + 20
    await touch('touchStart', sx, sy)
    await page.waitForTimeout(450) // long press
    await touch('touchMove', sx + 5, sy - 30)
    await expect(page.getByRole('region', { name: 'Idea drawer' })).toHaveCSS('opacity', '0.5')
    for (let i = 1; i <= 10; i++) { await touch('touchMove', sx + (chip.x + 20 - sx) * i / 10, sy - 30 + (chip.y + 20 - sy + 30) * i / 10); await page.waitForTimeout(16) }
    await touch('touchEnd')
    await expect.poll(async () => (await stored(page)).ideas.length).toBe(0)
    const t = await stored(page)
    expect(t.activities.find((a: Act) => a.title === 'Louvre highlights')).toMatchObject({ date: plus(1) })
    expect(await page.evaluate(() => window.scrollY)).toBe(0) // page did not scroll during the drag
  })

  test('touch scrolling the ideas grid does not start a drag', async ({ page, browserName, context }) => {
    test.skip(browserName !== 'chromium', 'CDP touch events need chromium')
    const ideas = Array.from({ length: 12 }, (_, i) => ({ id: `i${i}`, title: `Idea ${i}`, category: 'other' }))
    await seed(page, makeTrip({ ideas }))
    await page.setViewportSize({ width: 390, height: 780 })
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const cdp = await context.newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x!, y: y!, id: 1 }] })
    const card = (await page.getByRole('button', { name: /Idea 0/ }).boundingBox())!
    const list = page.getByRole('list', { name: 'Saved ideas' })
    await touch('touchStart', card.x + 100, card.y + 20)
    for (let i = 1; i <= 8; i++) { await touch('touchMove', card.x + 100 - i * 20, card.y + 20); await page.waitForTimeout(16) }
    await touch('touchEnd')
    await expect.poll(() => list.evaluate((el) => el.scrollLeft)).toBeGreaterThan(20)
    await expect(page.getByRole('region', { name: 'Idea drawer' })).toHaveCSS('opacity', '1')
    expect((await stored(page)).ideas).toHaveLength(12)
  })

  test('keyboard: sheet fields stay above the on-screen keyboard (mocked visualViewport)', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'viewport emulation')
    await seed(page, makeTrip({ activities: [{ id: 'a1', title: 'Louvre', date: plus(0), time: '14:30', category: 'culture', done: false }] }))
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/#/trip/t1/planner')
    await page.getByRole('button', { name: /Louvre/ }).click()
    await page.evaluate(() => document.documentElement.style.setProperty('--keyboard-inset', '300px'))
    const dialog = page.getByRole('dialog', { name: 'Edit activity' })
    // (the sheet springs in over ~450ms: measure once it has settled)
    await expect.poll(() => dialog.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(667 + 1)
    await expect(dialog).toHaveCSS('padding-bottom', /3[0-9]{2}px/)
  })

  test('keyboard: ideas drawer field rises above a mocked on-screen keyboard and the bottom bar hides', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'viewport emulation')
    await seed(page, makeTrip())
    await page.setViewportSize({ width: 375, height: 667 })
    await page.addInitScript(() => {
      const vv = Object.assign(new EventTarget(), { height: 667, width: 375, offsetTop: 0, offsetLeft: 0, scale: 1 })
      Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
      (window as unknown as { __vv: typeof vv }).__vv = vv
    })
    await page.goto('/#/trip/t1/planner?ideas=1')
    const field = page.getByLabel('New idea')
    await field.focus()
    await page.evaluate(() => { const vv = (window as any).__vv; vv.height = 667 - 300; vv.dispatchEvent(new Event('resize')) })
    await expect.poll(() => field.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(667 - 300)
    await expect(page.getByRole('navigation', { name: 'Trip navigation' })).not.toBeInViewport()
    await page.evaluate(() => { const vv = (window as any).__vv; vv.height = 667; vv.dispatchEvent(new Event('resize')) })
    // the drawer is still open, so the dock stays out of the way; closing the drawer brings it back
    await expect(page.getByRole('navigation', { name: 'Trip navigation' })).not.toBeInViewport()
    await page.getByRole('button', { name: 'Close idea drawer' }).click()
    await expect(page.getByRole('navigation', { name: 'Trip navigation' })).toBeInViewport()
  })

  test('missing trip redirects home', async ({ page }) => {
    await seed(page, makeTrip())
    await page.goto('/#/trip/nope/planner')
    await expect(page).toHaveURL(/#\/$/)
  })
})
