import { expect, test, type Page } from '@playwright/test'
import { useDrawerLayout } from '../helpers/viewport'

// The merged Days screen: one screen, two modes. View = the calm day (old Today), edit = the plan (old Planner).
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

function trip(over: Record<string, unknown> = {}) {
  return {
    id: 't1', destination: 'Paris', code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 0, createdAt: 1,
    activities: [{ id: 'a1', title: 'Coffee', date: plus(0), time: '09:00', category: 'food', done: false }],
    ideas: [{ id: 'i1', title: 'Louvre', category: 'culture' }], todos: [], ...over,
  }
}
async function seed(page: Page, t = trip()) {
  await page.addInitScript((tr) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: tr.id }))
  }, t)
}
const mode = (page: Page) => page.getByTestId('days-view').getAttribute('data-mode')
const toggle = (page: Page) => page.getByTestId('toggle-edit')
/** Presses the toggle without scrolling it into view, so a changed position can only come from the layout. */
const press = (page: Page) => toggle(page).evaluate((el) => (el as HTMLElement).click())

test.describe('Days: which mode it opens in', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page))
  // The days view is the default in every phase; only Edit plan (or an old planner / ideas link) switches to edit mode.
  for (const [label, over] of [
    ['during the trip', {}],
    ['before the trip', { start: plus(10), end: plus(12) }],
    ['after the trip', { start: plus(-10), end: plus(-8) }],
    ['with no dates yet', { undated: true, start: '2099-01-01', end: '2099-01-07' }],
  ] as const) {
    test(`${label} it opens in view mode`, async ({ page }) => {
      await seed(page, trip(over))
      await page.goto('/#/trip/t1')
      await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view')
    })
  }

  test('the button always wins over the default', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    expect(await mode(page)).toBe('view')
    await toggle(page).click()
    expect(await mode(page)).toBe('edit')
    const close = page.getByRole('button', { name: 'Close plan drawer' }) // Edit plan opens the plan drawer on phones; it sits over Done
    if (await close.count()) await close.click()
    await toggle(page).click()
    expect(await mode(page)).toBe('view')
  })

  test('the old planner address opens edit mode, also while already on Days; Done clears it so a reload stays calm', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    expect(await mode(page)).toBe('view')
    await page.evaluate(() => { location.hash = '#/trip/t1/planner' })
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'edit')
    await expect(page).toHaveURL(/edit=1/)
    await toggle(page).click()
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view')
    await expect(page).not.toHaveURL(/edit=1/)
    await page.reload()
    expect(await mode(page)).toBe('view')
  })

  test('?ideas=1 opens edit mode with the idea drawer', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1?ideas=1')
    expect(await mode(page)).toBe('edit')
    await expect(page.getByRole('region', { name: 'Plan' })).toBeVisible()
  })
})

test.describe('Days: switching mode keeps the screen still', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page))
  test('the trip strip, the dial and the day heading do not move between view and edit', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.waitForTimeout(400)
    const pos = async () => {
      const b = async (id: string) => { const x = (await page.getByTestId(id).boundingBox())!; return { y: Math.round(x.y), h: Math.round(x.height) } }
      return { strip: await b('trip-strip'), dial: await b('day-dial'), ideas: await b('ideas-chip'), count: await b('day-count') }
    }
    const view = await pos()
    await press(page)
    await page.waitForTimeout(400)
    expect(await pos()).toEqual(view)
    await press(page)
    await page.waitForTimeout(400)
    expect(await pos()).toEqual(view)
  })

  test('the way into edit mode is a quiet row after the list; while editing it is the same button, filled, and the top line says so', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const edit = toggle(page)
    await expect(edit).toHaveAccessibleName('Edit plan')
    const last = (await page.getByRole('button', { name: /Coffee/ }).boundingBox())!
    const heading = (await page.getByRole('heading', { name: /\w+day/ }).first().boundingBox())!
    expect((await edit.boundingBox())!.y).toBeGreaterThan(last.y) // after the list, not beside the date
    expect((await edit.boundingBox())!.y).toBeGreaterThan(heading.y + 100)
    await expect(page.getByRole('banner').getByRole('button')).toHaveCount(1) // only Back: nothing beside the date asks to be pressed
    await expect(page.getByTestId('days-view').getByRole('heading', { name: /\w+day/ }).locator('..').getByRole('button')).toHaveCount(0)
    await edit.focus()
    await edit.press('Enter') // keyboard: focus stays on it
    await expect(toggle(page)).toHaveAccessibleName('Done')
    await expect(toggle(page)).toBeFocused()
    await expect(page.getByTestId('day-count')).toHaveText('Editing · 1 activity')
    await toggle(page).press('Enter')
    await expect(toggle(page)).toHaveAccessibleName('Edit plan')
    await expect(toggle(page)).toBeFocused()
    await expect(page.getByTestId('day-count')).toHaveText('1 activity')
  })

  test('the count line sits in the same place in both modes', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const count = page.getByTestId('day-count')
    const y = (await count.boundingBox())!.y
    await press(page)
    await expect(count).toHaveText('Editing · 1 activity')
    expect((await count.boundingBox())!.y).toBe(y)
  })

  test('view mode cannot drag; edit mode can', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await expect(page.locator('[data-drop-period]')).toHaveCount(0)
    await expect(page.locator('[draggable="true"], [data-draggable]')).toHaveCount(0)
    await toggle(page).click()
    await expect(page.locator('[data-drop-period]').first()).toBeVisible()
  })

  test('the dock shortcut follows the mode (it opens the plan drawer in both modes)', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const tab = page.getByRole('navigation', { name: 'Trip navigation' }).locator('a[aria-current="page"]')
    await expect(tab).toHaveAccessibleDescription(/to Open the plan drawer/)
    await toggle(page).click() // Edit plan opens the plan drawer, and the dock steps aside while it is open
    await page.getByRole('button', { name: 'Close plan drawer' }).click()
    await expect(tab).toHaveAccessibleDescription(/to Open the plan drawer/)
  })

  test('stamping stays in Stamps: the Days list has no stamp controls', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await expect(page.getByRole('button', { name: /stamp/i })).toHaveCount(0)
    await toggle(page).click()
    await expect(page.getByRole('button', { name: /stamp/i })).toHaveCount(0)
  })
})
