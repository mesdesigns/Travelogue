import { expect, test, type Page } from '@playwright/test'
import { useDrawerLayout } from '../helpers/viewport'

const d = new Date()
const iso = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const trip = {
  id: 't1', destination: 'Lisbon', code: 'LIS', start: iso(-1), end: iso(3), colorIndex: 3, createdAt: 1,
  activities: [], ideas: [{ id: 'i1', title: 'Sunset viewpoint', category: 'nature' }], todos: [{ id: 'd1', title: 'Pack clothes', done: false }],
}
async function seed(page: Page) {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
  }, trip)
}

test.describe('toast', () => {
  test('has a close button that dismisses it', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.getByRole('checkbox', { name: 'Mark “Pack clothes” as done' }).click()
    const toast = page.getByRole('status').filter({ hasText: 'Undo' })
    await expect(toast).toBeVisible()
    await toast.getByRole('button', { name: 'Dismiss' }).click()
    await expect(toast).toHaveCount(0)
    // dismissing is not undoing: the to-do stays done
    const todos = await page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0].todos)
    expect(todos[0].done).toBe(true)
  })

  test('can be swiped away', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.getByRole('checkbox', { name: 'Mark “Pack clothes” as done' }).click()
    const toast = page.getByRole('status').filter({ hasText: 'Undo' })
    await expect(toast).toBeVisible()
    await page.waitForTimeout(500) // let the enter animation settle
    const b = (await toast.boundingBox())!
    await page.mouse.move(b.x + 40, b.y + b.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + 140, b.y + b.height / 2, { steps: 6 })
    await page.mouse.up()
    await expect(toast).toHaveCount(0, { timeout: 2000 })
  })
})

test.describe('ideas drawer', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // the drawer layout is for narrow windows; wide-layout.spec.ts covers the panes
  const drawer = (p: Page) => p.getByRole('region', { name: 'Ideas', exact: true })
  test('drag the handle down to close it', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner?ideas=1')
    await expect(drawer(page)).toBeVisible()
    await page.waitForTimeout(400)
    const h = (await drawer(page).getByRole('heading', { name: 'Ideas' }).boundingBox())! // the top line is the grab zone
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.mouse.down()
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + 160, { steps: 8 })
    await page.mouse.up()
    await expect(drawer(page)).toHaveCount(0, { timeout: 2000 })
  })

  test('a short drag springs back and keeps it open', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner?ideas=1')
    await expect(drawer(page)).toBeVisible()
    await page.waitForTimeout(400)
    const h = (await drawer(page).getByRole('heading', { name: 'Ideas' }).boundingBox())! // the top line is the grab zone
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 4; i++) { await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + 8 * i); await page.waitForTimeout(60) } // slow, short: not a flick
    await page.mouse.up()
    await page.waitForTimeout(600)
    await expect(drawer(page)).toBeVisible()
  })

  test('tapping the handle still closes it', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner?ideas=1')
    await expect(drawer(page)).toBeVisible()
    await page.waitForTimeout(400)
    await drawer(page).getByRole('button', { name: 'Close ideas' }).click()
    await expect(drawer(page)).toHaveCount(0)
  })
})

test('a bottom sheet closes with a swipe down on its grab handle', async ({ page }) => {
  await seed(page)
  await page.goto('/#/')
  await page.getByTestId('add-trip').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await page.waitForTimeout(700) // slide-in spring (450ms) has finished
  const b = (await dialog.boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + 14)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + 220, { steps: 8 })
  await page.mouse.up()
  await expect(dialog).toHaveCount(0, { timeout: 2000 })
})

test('swiping sideways moves between Days and Stamps', async ({ page, context, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium', 'touch gesture via CDP')
  await seed(page)
  await page.goto('/#/trip/t1')
  await expect(page.getByRole('link', { name: 'Stamps' })).toBeVisible()
  await page.waitForTimeout(300)
  const cdp = await context.newCDPSession(page)
  // below the day dial, which keeps sideways swipes for itself; measured once, on Days (Stamps has no dial)
  const dial = (await page.getByTestId('day-dial').boundingBox())!
  const y = dial.y + dial.height + 24
  const swipe = async (x0: number, x1: number) => {
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x!, y, id: 1 }] })
    await send('touchStart', x0)
    for (let i = 1; i <= 6; i++) { await send('touchMove', x0 + ((x1 - x0) * i) / 6); await page.waitForTimeout(12) }
    await send('touchEnd')
  }
  const w = page.viewportSize()!.width, R = w - 40, L = 40 // stay clear of the screen edges (edge swipes are the OS's)
  await swipe(R, L)
  await expect(page).toHaveURL(/#\/trip\/t1\/stamps$/)
  await swipe(R, L) // no tab after the last one
  await expect(page).toHaveURL(/#\/trip\/t1\/stamps$/)
  await swipe(L, R)
  await expect(page).toHaveURL(/#\/trip\/t1$/)
})

test('touch: swiping a to-do left deletes it and does not switch tab', async ({ page, context, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium', 'touch gesture via CDP')
  await seed(page)
  await page.goto('/#/trip/t1')
  const row = page.getByTestId('todo-row').filter({ hasText: 'Pack clothes' })
  await row.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(300)
  const b = (await row.boundingBox())!
  const y = b.y + b.height / 2, x0 = b.x + b.width - 30, x1 = b.x + 24
  const cdp = await context.newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x!, y, id: 1 }] })
  await send('touchStart', x0)
  for (let i = 1; i <= 8; i++) { await send('touchMove', x0 + ((x1 - x0) * i) / 8); await page.waitForTimeout(12) }
  await send('touchEnd')
  await expect(page.getByTestId('todo-row').filter({ hasText: 'Pack clothes' })).toHaveCount(0)
  await expect(page).toHaveURL(/#\/trip\/t1$/) // still on Days
  const todos = await page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0].todos)
  expect(todos).toEqual([])
})
