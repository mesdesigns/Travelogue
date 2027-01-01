import { expect, test, type Page } from '@playwright/test'
import { mixColor } from '../helpers/color'
import { useDrawerLayout } from '../helpers/viewport'

const trip = (id: string, destination: string, code: string, start: string, end: string, colorIndex = 0, booklet = false) => ({
  id, destination, code, start, end, colorIndex, activities: [], ideas: [], todos: [], createdAt: 1,
  ...(booklet ? { booklet: { createdAt: 2 } } : {}),
})
const iso = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

async function seed(page: Page, trips: unknown[] = [], selectedId: string | null = null) {
  await page.addInitScript(([tr, sel]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if ((tr as unknown[]).length) localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: tr, selectedId: sel }))
  }, [trips, selectedId] as const)
}

// The wheel and its gestures are the phone Home; tablet and desktop show the coverflow (wide-layout.spec.ts).
test.beforeEach(({ page }) => useDrawerLayout(page))

test('empty state: callouts and add-trip flow persists across reload', async ({ page }) => {
  await seed(page)
  await page.goto('/#/')
  await expect(page.getByText('You currently don’t have any trips.')).toBeVisible()
  await expect(page.getByText('You don’t have booklets yet.')).toBeVisible()
  await page.getByTestId('add-trip').click()
  const dialog = page.getByRole('dialog', { name: 'Add trip' })
  await expect(dialog).toBeVisible()
  // destination is required
  await dialog.getByTestId('trip-save').click()
  await expect(dialog.getByRole('alert')).toContainText('Enter a destination')
  await dialog.getByLabel('Destination').fill('Lisbon')
  await mixColor(dialog, '#2a4d8f')
  await dialog.getByTestId('trip-save').click()
  await expect(page).toHaveURL(/#\/trip\/.+/)
  await page.goto('/#/')
  // the new trip starts today, so Home pins it instead of putting it on the wheel
  const pinned = page.getByTestId('happening-now').getByRole('button', { name: 'Open Lisbon' })
  await expect(pinned).toBeVisible()
  await expect(page.getByRole('option')).toHaveCount(0)
  await page.reload()
  await expect(pinned).toBeVisible()
})

test('date range calendar: pick a range with the keyboard and apply', async ({ page }) => {
  await seed(page)
  await page.goto('/#/')
  await page.getByTestId('add-trip').click()
  await page.getByTestId('date-field').click()
  const grid = page.getByRole('grid')
  await expect(grid).toBeVisible()
  await expect(page.locator('select')).toHaveCount(0) // no system drop-downs: month and year are picked in the app
  await page.getByTestId('calendar-title').click()
  const startYear = Number((await page.getByRole('group', { name: 'Choose month and year' }).locator('span[aria-live]').innerText()).trim())
  await page.getByRole('button', { name: 'Next year' }).click()
  await expect(page.getByRole('group', { name: 'Choose month and year' }).locator('span[aria-live]')).toHaveText(String(startYear + 1))
  await page.getByRole('button', { name: 'Mar', exact: true }).click()
  await expect(page.getByTestId('calendar-title')).toContainText(`March ${startYear + 1}`)
  await grid.getByRole('button', { name: /^\w+day 10 March/ }).click()
  await grid.getByRole('button', { name: /^\w+day 14 March/ }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByTestId('date-field')).toContainText('10–14 Mar')
  await expect(page.getByText('5 days in total')).toBeVisible()
})

test('carousel: select neighbor by tap and keyboard, open selected, many trips', async ({ page }) => {
  const trips = [
    trip('a', 'Berlin', 'BER', iso(5), iso(8), 3), trip('b', 'Lisbon', 'LIS', iso(13), iso(16), 1),
    trip('c', 'Paris', 'PAR', iso(20), iso(28), 0), trip('d', 'Rome', 'ROM', iso(54), iso(57), 2),
    trip('e', 'A destination with an extremely long name that must truncate gracefully', 'ADE', iso(90), iso(94), 4),
    trip('f', 'Tokyo', 'TYO', iso(120), iso(130), 4),
  ]
  await seed(page, trips, 'c')
  await page.goto('/#/')
  const opts = page.getByRole('option')
  await expect(opts).toHaveCount(6)
  await expect(page.getByRole('option', { name: /^Paris/ })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('option', { name: /^Lisbon/ }).click({ force: true })
  await expect(page.getByRole('option', { name: /^Lisbon/ })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('listbox').focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option', { name: /^Paris/ })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('End')
  await expect(page.getByRole('option', { name: /^Tokyo/ })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/trip\/f$/)
})

test('booklets row only lists concluded trips and opens the booklet', async ({ page }) => {
  await seed(page, [trip('a', 'Berlin', 'BER', iso(5), iso(8)), trip('z', 'Paris', 'PAR', iso(-30), iso(-25), 0, true)], 'a')
  await page.goto('/#/')
  await expect(page.getByTestId('booklets').getByRole('link', { name: /Paris/ })).toBeVisible()
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.getByTestId('booklets').getByRole('link').click()
  await expect(page).toHaveURL(/#\/trip\/z\/booklet$/)
})

test('settings button navigates', async ({ page }) => {
  await seed(page)
  await page.goto('/#/')
  await page.getByRole('button', { name: 'You' }).click()
  await expect(page).toHaveURL(/\#\/you$/)
})

test.describe('trip wheel gestures', () => {
  const six = () => [
    trip('a', 'Berlin', 'BER', iso(5), iso(8), 3), trip('b', 'Lisbon', 'LIS', iso(13), iso(16), 1),
    trip('c', 'Paris', 'PAR', iso(20), iso(28), 0), trip('d', 'Rome', 'ROM', iso(54), iso(57), 2),
    trip('e', 'Madrid', 'MAD', iso(90), iso(94), 4), trip('f', 'Tokyo', 'TYO', iso(120), iso(130), 4),
  ]
  async function touchDrag(page: Page, context: import('@playwright/test').BrowserContext, x: number, y0: number, y1: number, steps: number, stepMs: number) {
    const cdp = await context.newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y!, id: 1 }] })
    await send('touchStart', y0)
    for (let i = 1; i <= steps; i++) { await send('touchMove', y0 + ((y1 - y0) * i) / steps); await page.waitForTimeout(stepMs) }
    await send('touchEnd')
  }
  const selected = (page: Page) => page.locator('[role=option][aria-selected=true]')

  test('dragging follows the finger, does not open the trip, and snaps to a card', async ({ page, context, isMobile, browserName }) => {
    test.skip(!isMobile || browserName !== 'chromium', 'touch gesture via CDP')
    await seed(page, six(), 'a')
    await page.goto('/#/')
    await expect(selected(page)).toHaveAccessibleName(/^Berlin/)
    const box = (await page.getByRole('listbox').boundingBox())!
    // slow drag up by ~1.2 cards
    await touchDrag(page, context, box.x + box.width / 2, box.y + box.height / 2 + 40, box.y + box.height / 2 - 80, 12, 16)
    await expect(page).toHaveURL(/#\/$/) // a drag is not a tap
    await expect(selected(page)).toHaveAccessibleName(/^Lisbon/)
    // after settling the selected card is centered and fully visible
    await page.waitForTimeout(700)
    const c = (await selected(page).boundingBox())!
    expect(Math.abs(c.y + c.height / 2 - (box.y + box.height / 2))).toBeLessThan(3)
  })

  test('a fast flick skips several cards; a flick at the end rubber-bands back', async ({ page, context, isMobile, browserName }) => {
    test.skip(!isMobile || browserName !== 'chromium', 'touch gesture via CDP')
    await seed(page, six(), 'a')
    await page.goto('/#/')
    const box = (await page.getByRole('listbox').boundingBox())!
    const x = box.x + box.width / 2, cy = box.y + box.height / 2
    await touchDrag(page, context, x, cy + 60, cy - 60, 4, 10) // quick
    await page.waitForTimeout(900)
    const name = await selected(page).getAttribute('aria-label')
    expect(name).not.toMatch(/^(Berlin|Lisbon)/) // traveled further than one card
    // flick downward at the very top must come back to the first card, not get stuck out of range
    for (let i = 0; i < 3; i++) { await touchDrag(page, context, x, cy - 60, cy + 90, 4, 10); await page.waitForTimeout(150) }
    await page.waitForTimeout(900)
    await expect(selected(page)).toHaveAccessibleName(/^Berlin/)
    const c = (await selected(page).boundingBox())!
    expect(Math.abs(c.y + c.height / 2 - cy)).toBeLessThan(3)
  })

  test('the wheel height does not change when the selection changes', async ({ page }) => {
    await seed(page, six(), 'a')
    await page.goto('/#/')
    const h0 = (await page.getByRole('listbox').boundingBox())!.height
    await page.getByRole('listbox').focus()
    await page.keyboard.press('End')
    await expect(selected(page)).toHaveAccessibleName(/^Tokyo/)
    expect((await page.getByRole('listbox').boundingBox())!.height).toBe(h0)
  })

  test('mouse wheel scrubs through trips', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse wheel')
    await seed(page, six(), 'a')
    await page.goto('/#/')
    const box = (await page.getByRole('listbox').boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, 70)
    await expect(selected(page)).toHaveAccessibleName(/^Lisbon/)
  })

  test('wheel cards stay below an open sheet (backdrop covers them)', async ({ page }) => {
    await seed(page, six(), 'a')
    await page.goto('/#/')
    await page.getByTestId('add-trip').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.waitForTimeout(700) // sheet slide-in finished
    // whatever is on top of the selected card's center must be the sheet or backdrop, not the card
    const sel = (await page.locator('[role=option][aria-selected=true]').boundingBox())!
    const vh = await page.evaluate(() => innerHeight)
    test.skip(sel.y + sel.height / 2 >= vh, 'selected card is below the fold on this screen')
    const hit = await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return { inWheel: !!el?.closest('[role=option]'), found: !!el } }, [sel.x + sel.width / 2, sel.y + sel.height / 2])
    test.skip(!hit.found, 'selected card is outside the visible viewport on this screen')
    expect(hit.inWheel).toBe(false) // the dialog or its backdrop, never a card
  })
})

test.describe('wheel sort', () => {
  const trips = () => [
    trip('a', 'Rome', 'ROM', iso(40), iso(44), 3), trip('b', 'Oslo', 'OSL', iso(10), iso(12), 1),
    trip('c', 'Paris', 'PAR', iso(5), iso(7), 3), trip('d', 'Lisbon', 'LIS', iso(20), iso(23), 6),
  ]
  const order = async (page: Page) => { await page.getByRole('option').first().waitFor(); return page.getByRole('option').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') ?? '').split(',')[0])) }

  test('no switch with a single trip', async ({ page }) => {
    await seed(page, [trip('a', 'Rome', 'ROM', iso(4), iso(6))])
    await page.goto('/#/')
    await expect(page.getByTestId('sort-toggle')).toHaveCount(0)
  })

  test('by date by default; the labelled button groups by color, is at least 44px, and the choice is remembered', async ({ page }) => {
    await seed(page, trips(), 'c')
    await page.goto('/#/')
    expect(await order(page)).toEqual(['Paris', 'Oslo', 'Lisbon', 'Rome'])
    const btn = page.getByTestId('sort-toggle')
    await expect(btn).toContainText('By date')
    const box = (await btn.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    await btn.click()
    await expect(btn).toContainText('By color')
    // Paris and Rome share a color: Paris (soonest) first, Rome right after; then Oslo, then Lisbon
    expect(await order(page)).toEqual(['Paris', 'Rome', 'Oslo', 'Lisbon'])
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-settings')!).wheelSort))).toBe('color')
    await page.reload()
    await expect(page.getByTestId('sort-toggle')).toContainText('By color')
    expect(await order(page)).toEqual(['Paris', 'Rome', 'Oslo', 'Lisbon'])
    await page.getByTestId('sort-toggle').click()
    expect(await order(page)).toEqual(['Paris', 'Oslo', 'Lisbon', 'Rome'])
  })
})
