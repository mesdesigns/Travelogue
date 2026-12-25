import { expect, test, type Page } from '@playwright/test'
import { dockShortcut, dockSwipeUp, openIdeas } from '../helpers/dock'
import { mixColor } from '../helpers/color'
import { useDrawerLayout } from '../helpers/viewport'

const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

const trip = (over: Record<string, unknown> = {}) => ({
  id: 't1', destination: 'Paris', code: 'PAR', start: plus(0), end: plus(4), colorIndex: 0, createdAt: 1,
  activities: [{ id: 'a1', title: 'Louvre highlights', date: plus(0), time: '10:00', category: 'culture', done: false }],
  ideas: [], todos: [], ...over,
})
async function seed(page: Page, t = trip(), settings: Record<string, unknown> = {}) {
  await page.addInitScript(([tr, st]) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, ...(st as object) }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: 't1' }))
  }, [t, settings] as const)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
const dock = (page: Page) => page.getByRole('navigation', { name: 'Trip navigation' })

test.describe('dock shortcut: hold the current tab and swipe up', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // the drawer layout is for narrow windows; wide-layout.spec.ts covers the panes
  test('there is no round action button any more', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await expect(dock(page).getByRole('button')).toHaveCount(0)
    await expect(dock(page).getByRole('link')).toHaveCount(2)
  })

  test('Today: hold + swipe up opens the plan drawer', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse gesture')
    await seed(page)
    await page.goto('/#/trip/t1')
    await dockSwipeUp(page)
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
  })

  test('Planner: hold + swipe up opens the idea drawer; Stamps: it concludes (when over)', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse gesture')
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await dockSwipeUp(page)
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
  })

  test('a plain tap and a hold without swiping do nothing', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse gesture')
    await seed(page)
    await page.goto('/#/trip/t1')
    const tab = dock(page).locator('a[aria-current="page"]')
    await tab.click()
    await dockSwipeUp(page, { hold: 400, rise: 8 }) // held, but not far enough
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(/#\/trip\/t1$/)
  })

  test('an upward swipe works without pausing first, and a sideways one does not', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse gesture')
    await seed(page)
    await page.goto('/#/trip/t1')
    const box = (await dock(page).locator('a[aria-current="page"]').boundingBox())!
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    await page.mouse.move(x, y); await page.mouse.down()
    await page.mouse.move(x + 90, y - 20, { steps: 4 }) // mostly sideways: a normal drag
    await page.mouse.up()
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toHaveCount(0)
    await dockSwipeUp(page, { hold: 0, rise: 70 }) // no pause, a bit off-axis is fine
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
  })

  test('the Up arrow on the focused current tab does the same, and the tab says so', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const tab = dock(page).locator('a[aria-current="page"]')
    await expect(tab).toHaveAttribute('aria-keyshortcuts', 'ArrowUp')
    await expect(tab).toHaveAccessibleDescription(/hold and swipe up, or press the Up arrow, to Open your ideas/)
    await dockShortcut(page)
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
  })
})

test.describe('the dock steps aside', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // drawer layout; wide-layout.spec.ts covers the panes
  test('while a sheet is open, and returns when it closes', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await expect(dock(page)).toBeInViewport()
    await dockShortcut(page)
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
    await expect(dock(page)).not.toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeHidden()
    await expect(dock(page)).toBeInViewport()
  })

  test('while the idea drawer is open, and returns when it closes', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
    await expect(dock(page)).not.toBeInViewport()
    await page.getByRole('button', { name: 'Close ideas' }).click()
    await expect(dock(page)).toBeInViewport()
  })

  test('while a text field has the on-screen keyboard (touch devices)', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch devices only')
    await seed(page)
    await page.goto('/#/trip/t1')
    await expect(dock(page)).toBeInViewport()
    await page.getByLabel('New to-do').focus()
    await expect(dock(page)).not.toBeInViewport()
    await page.getByLabel('New to-do').blur()
    await expect(dock(page)).toBeInViewport()
  })
})

test.describe('turning an activity back into an idea', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // drawer layout; wide-layout.spec.ts covers the panes
  test('the edit sheet has a button for it, with undo', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: /Louvre highlights/ }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Edit activity' })
    await dialog.getByTestId('activity-to-idea').click()
    await expect(dialog).toHaveCount(0)
    let t = await stored(page)
    expect(t.activities).toHaveLength(0)
    expect(t.ideas).toEqual([expect.objectContaining({ title: 'Louvre highlights', category: 'culture', time: '10:00' })])
    await page.getByRole('button', { name: 'Undo' }).click()
    t = await stored(page)
    expect(t.activities.map((a: { title: string }) => a.title)).toEqual(['Louvre highlights'])
    expect(t.ideas).toHaveLength(0)
  })

  test('a stamped activity has no such button (it already happened)', async ({ page }) => {
    await seed(page, trip({ activities: [{ id: 'a1', title: 'Louvre highlights', date: plus(0), category: 'culture', done: true, doneAt: 5 }] }))
    await page.goto('/#/trip/t1/planner')
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await expect(page.getByRole('dialog', { name: 'Edit activity' })).toBeVisible()
    await expect(page.getByTestId('activity-to-idea')).toHaveCount(0)
  })

  test('dragging an activity in the Planner shows an ideas tray; dropping on it makes it an idea', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile || browserName !== 'chromium', 'mouse drag only on desktop chromium')
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByTestId('ideas-tray')).toHaveCount(0)
    const pill = page.getByRole('button', { name: /Louvre highlights/ })
    const p = (await pill.boundingBox())!
    await page.mouse.move(p.x + 30, p.y + 20)
    await page.mouse.down()
    await page.mouse.move(p.x + 50, p.y + 60, { steps: 4 })
    const tray = page.getByTestId('ideas-tray')
    await expect(tray).toBeVisible()
    await expect(dock(page)).not.toBeInViewport() // the tray takes the dock's place
    const tb = (await tray.boundingBox())!
    await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 8 })
    await expect(tray).toHaveClass(/scale-\[1\.03\]/)
    await page.mouse.up()
    await expect(tray).toHaveCount(0)
    await expect(dock(page)).toBeInViewport()
    const t = await stored(page)
    expect(t.activities).toHaveLength(0)
    expect(t.ideas[0]).toMatchObject({ title: 'Louvre highlights' })
  })

  test('the tray does not show while an idea (not an activity) is dragged', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile || browserName !== 'chromium', 'mouse drag only on desktop chromium')
    await seed(page, trip({ activities: [], ideas: [{ id: 'i1', title: 'Louvre highlights', category: 'culture' }] }))
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const c = (await page.getByRole('button', { name: /Louvre highlights/ }).boundingBox())!
    await page.mouse.move(c.x + 20, c.y + 20)
    await page.mouse.down()
    await page.mouse.move(c.x + 40, c.y - 40, { steps: 4 })
    await expect(page.getByTestId('ideas-tray')).toHaveCount(0)
    await page.mouse.up()
  })
})

test.describe('booklets are marked beta', () => {
  test('on Home, when making one and when viewing one', async ({ page }) => {
    await seed(page, trip({ start: '2027-01-03', end: '2027-01-05', activities: [], booklet: { createdAt: 2 } }))
    await page.goto('/#/')
    await expect(page.getByRole('heading', { name: 'Recent booklets' }).locator('xpath=..').getByTestId('beta-badge')).toHaveText('Beta')
    await page.goto('/#/trip/t1/booklet')
    await expect(page.getByTestId('beta-badge')).toBeVisible()
  })
})

test.describe('to-dos sync with your devices, not with the travel partner', () => {
  test('Today says where the to-dos live', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await expect(page.getByTestId('todo-scope')).toHaveText('Only on this device')
  })

  test('with an account a trip says its to-dos are on all your devices', async ({ page }) => {
    await seed(page, trip(), { account: { name: 'me@x.de', server: '' } })
    await page.goto('/#/trip/t1')
    await expect(page.getByTestId('todo-scope')).toHaveText('On all your devices')
  })

  test('a trip shared with the partner keeps to-dos private until switched on; that is remembered', async ({ page }) => {
    await seed(page, trip({ shared: true }), { account: { name: 'me@x.de', server: '' }, partner: { name: 'Sam' } })
    await page.goto('/#/trip/t1')
    await expect(page.getByTestId('todo-scope')).toHaveText('Just for you')
    await page.getByRole('button', { name: 'Edit trip' }).click()
    const sw = page.getByTestId('trip-todos-share')
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await expect(sw).toContainText('not with your travel partner')
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'true')
    expect((await stored(page)).todosShared).toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('todo-scope')).toHaveText('Shared with your travel partner')
  })

  test('a trip that is not shared with a partner has no to-do share switch', async ({ page }) => {
    await seed(page, trip(), { account: { name: 'me@x.de', server: '' }, partner: { name: 'Sam' } })
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: 'Edit trip' }).click()
    await expect(page.getByTestId('trip-todos-share')).toHaveCount(0)
  })
})

test.describe('trip colors: only the ones you add', () => {
  test('a new trip offers no ready-made colors, just a way to mix one', async ({ page }) => {
    await seed(page, trip(), {})
    await page.goto('/#/')
    await page.getByTestId('add-trip').click()
    const dialog = page.getByRole('dialog', { name: 'Add trip' })
    await expect(dialog.getByRole('radio')).toHaveCount(1) // the custom tile
    await expect(dialog.getByTestId('color-empty-hint')).toBeVisible()
  })

  test('a color you mix becomes a swatch next time', async ({ page }) => {
    await seed(page, trip(), {})
    await page.goto('/#/')
    await page.getByTestId('add-trip').click()
    let dialog = page.getByRole('dialog', { name: 'Add trip' })
    await dialog.getByLabel('Destination').fill('Rome')
    await mixColor(dialog, '#2a4d8f')
    await dialog.getByTestId('trip-save').click()
    await expect(page).toHaveURL(/#\/trip\//) // saving opens the new trip; going Home before that lands in a race
    await page.goto('/#/')
    await page.getByTestId('add-trip').click()
    dialog = page.getByRole('dialog', { name: 'Add trip' })
    await expect(dialog.getByRole('radio', { name: 'Saved color #2a4d8f' })).toBeVisible()
    await expect(dialog.getByRole('radio')).toHaveCount(2) // that swatch + the custom tile
  })
})
