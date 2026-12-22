import { expect, test, type Page } from '@playwright/test'
import { dockShortcut } from '../helpers/dock'
import { useDrawerLayout } from '../helpers/viewport'

const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const trip = {
  id: 't1', destination: 'Paris', code: 'PAR', start: plus(0), end: plus(4), colorIndex: 0, createdAt: 1, activities: [], todos: [],
  ideas: [1, 2, 3, 4, 5, 6].map((n) => ({ id: `i${n}`, title: `Idea ${n}`, category: 'culture' })),
}
async function seed(page: Page) {
  await page.addInitScript((tr) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: 't1' }))
  }, trip)
}
const tab = (page: Page) => page.getByRole('navigation', { name: 'Trip navigation' }).locator('a[aria-current="page"]')
const panelTop = (page: Page) => page.locator('.sheet-panel').evaluate((e) => e.getBoundingClientRect().top)
const drawer = (page: Page) => page.locator('section[aria-label="Plan"]') // not by role: it is aria-hidden while still being pulled up
const height = async (page: Page) => (await drawer(page).locator('> div').boundingBox())!.height

async function holdTab(page: Page) {
  const b = (await tab(page).boundingBox())!
  const x = b.x + b.width / 2, y = b.y + b.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.waitForTimeout(320)
  return { x, y }
}

test.describe('drawers slide', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // the drawer layout is for narrow windows; wide-layout.spec.ts covers the panes
  test.skip(({ isMobile }) => isMobile, 'mouse gesture')

  test('the add sheet follows the finger while swiping up from the dock, and slides back when let go early', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const vh = page.viewportSize()!.height
    const { x, y } = await holdTab(page)
    await page.mouse.move(x, y - 20, { steps: 3 })
    await expect(page.locator('.sheet-panel')).toHaveCount(1)
    const a = await panelTop(page)
    expect(a).toBeLessThan(vh) // already rising...
    await page.mouse.move(x, y - 50, { steps: 3 })
    expect(await panelTop(page)).toBeLessThan(a - 20) // ...and it keeps following
    await page.mouse.move(x, y - 4, { steps: 3 }) // back down: not far enough to open
    await page.mouse.up()
    await expect(page.locator('.sheet-panel')).toHaveCount(0) // slid away again
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('letting go past the threshold settles the sheet open', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const { x, y } = await holdTab(page)
    await page.mouse.move(x, y - 100, { steps: 6 })
    await page.mouse.up()
    await expect(page.getByRole('region', { name: 'Plan' })).toBeVisible()
    await expect.poll(async () => (await page.getByRole('region', { name: 'Plan' }).boundingBox())!.y).toBeLessThan(page.viewportSize()!.height / 2)
  })

  test('a closing sheet slides down instead of just fading', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: 'Edit trip' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForTimeout(700) // entrance finished
    const open = await panelTop(page)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(120)
    expect(await panelTop(page)).toBeGreaterThan(open + 30)
    await expect(page.locator('.sheet-panel')).toHaveCount(0)
  })

  test('the idea drawer slides in and out, and follows the swipe', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    const vh = page.viewportSize()!.height
    const { x, y } = await holdTab(page)
    await page.mouse.move(x, y - 40, { steps: 4 })
    await expect(drawer(page)).toHaveCount(1)
    const mid = (await drawer(page).boundingBox())!.y
    expect(mid).toBeLessThan(vh)
    await page.mouse.move(x, y - 100, { steps: 4 })
    expect((await drawer(page).boundingBox())!.y).toBeLessThan(mid - 20)
    await page.mouse.up()
    await expect(drawer(page)).toBeVisible()
    await page.waitForTimeout(700)
    const open = (await drawer(page).boundingBox())!.y
    await page.getByRole('button', { name: 'Close plan drawer' }).click()
    await page.waitForTimeout(120)
    expect((await drawer(page).boundingBox())!.y).toBeGreaterThan(open + 30)
    await expect(drawer(page)).toHaveCount(0)
  })

  test('the idea drawer is tall from the start and does not jump while typing', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await dockShortcut(page)
    await expect(drawer(page)).toBeVisible()
    await page.waitForTimeout(700)
    const before = await height(page)
    expect(before).toBeGreaterThan(330) // field, tags and the idea grid all fit
    await expect(drawer(page).getByRole('radiogroup')).toBeVisible()
    await drawer(page).getByRole('textbox').focus()
    await page.waitForTimeout(600)
    expect(Math.abs((await height(page)) - before)).toBeLessThan(8)
    await page.locator('body').click({ position: { x: 5, y: 5 } }) // drawer closes on outside tap; focus leaves first
  })

  test('the idea drawer shrinks while an idea is dragged out of it', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'mouse drag only on desktop chromium')
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await dockShortcut(page)
    await expect(drawer(page)).toBeVisible()
    await page.waitForTimeout(700)
    const before = await height(page)
    const card = (await drawer(page).getByRole('button', { name: /Idea 1/ }).boundingBox())!
    await page.mouse.move(card.x + 30, card.y + 20)
    await page.mouse.down()
    await page.mouse.move(card.x + 40, card.y - 80, { steps: 5 })
    await expect.poll(() => height(page)).toBeLessThan(before - 60)
    await page.mouse.up()
    await expect.poll(() => height(page)).toBeGreaterThan(before - 20) // back to full size
  })
})
