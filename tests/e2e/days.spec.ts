import { expect, test, type Page } from '@playwright/test'
import { dockShortcut } from '../helpers/dock'
import { useDrawerLayout } from '../helpers/viewport'

// The merged Days screen: one screen, no modes. The quest log itself is covered in quest-log.spec.ts.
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
test.describe('Days: one screen', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page))
  for (const [label, over] of [
    ['during the trip', {}],
    ['before the trip', { start: plus(10), end: plus(12) }],
    ['after the trip', { start: plus(-10), end: plus(-8) }],
    ['with no dates yet', { undated: true, start: '2099-01-01', end: '2099-01-07' }],
  ] as const) {
    test(`${label} there is no mode to switch: add and ideas are right there`, async ({ page }) => {
      await seed(page, trip(over))
      await page.goto('/#/trip/t1')
      await expect(page.getByRole('button', { name: 'Add to Morning' })).toBeVisible()
      await expect(page.getByTestId('ideas-chip')).toBeVisible()
      await expect(page.getByTestId('toggle-edit')).toHaveCount(0)
    })
  }

  test('the arrow of the dial sits clear above the chosen day', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const needle = page.locator('[data-testid="day-dial"] > span[aria-hidden="true"]')
    const tile = page.locator('[data-testid="day-dial"] [role=option][aria-selected=true] > span').first()
    await expect(tile).toBeVisible()
    await expect.poll(async () => {
      const n = (await needle.boundingBox())!, b = (await tile.boundingBox())!
      return b.y - (n.y + n.height)
    }).toBeGreaterThanOrEqual(2)
  })

  test('the old planner address lands on Days', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await expect(page.getByTestId('days-view')).toBeVisible()
    await expect(page).toHaveURL(/trip\/t1$/)
  })

  test('?ideas=1 opens the idea drawer; closing it cleans the address so a reload stays calm', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1?ideas=1')
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Close ideas' }).click()
    await expect(page).not.toHaveURL(/ideas=1/)
    await page.reload()
    await expect(page.getByTestId('days-view')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toHaveCount(0)
  })

  test('opening the drawer does not move the strip, the dial or the chip', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.waitForTimeout(400)
    const pos = async () => {
      const b = async (id: string) => { const x = (await page.getByTestId(id).boundingBox())!; return Math.round(x.y + x.height / 2 + await page.evaluate(() => window.scrollY)) } // page position of the centre: the day may scroll up out of the tray's way, and the selected chip grows around its centre
      return { strip: await b('trip-strip'), dial: await b('day-dial'), ideas: await b('ideas-chip') }
    }
    const before = await pos()
    await page.getByTestId('ideas-chip').click()
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
    await page.waitForTimeout(400)
    const after = await pos()
    for (const k of ['strip', 'dial', 'ideas'] as const) expect(Math.abs(after[k] - before[k]), k).toBeLessThanOrEqual(1) // Firefox rounds a half pixel either way
  })

  test('the dock shortcut opens the plan drawer', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    const tab = page.getByRole('navigation', { name: 'Trip navigation' }).locator('a[aria-current="page"]')
    await expect(tab).toHaveAccessibleDescription(/to Open your ideas/)
    await dockShortcut(page)
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
  })

  test('stamping stays in Stamps: the Days list has no stamp controls', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await expect(page.getByRole('button', { name: /stamp/i })).toHaveCount(0)
  })
})
