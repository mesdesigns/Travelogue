import { expect, test } from '@playwright/test'

const d = new Date()
const iso = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const trip = { id: 't1', destination: 'Lisbon', code: 'LIS', start: iso(-1), end: iso(3), colorIndex: 3, createdAt: 1, activities: [], ideas: [], todos: [] }

// The dock's sliding pill used to animate `left`, which re-lays the page out on every frame (and reports layout shifts).
// It must slide with `transform` and still end exactly under the chosen tab.
test('the dock indicator slides with transform, not layout, and lands under the tab', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: 'mobile' }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
    ;(window as any).__shift = 0
    new PerformanceObserver((l) => { for (const e of l.getEntries()) (window as any).__shift += (e as any).value }).observe({ type: 'layout-shift', buffered: true })
  }, trip)
  await page.goto('/#/trip/t1')
  const nav = page.getByRole('navigation', { name: 'Trip navigation' })
  const ind = page.getByTestId('dock-indicator')
  await expect(ind).toBeVisible()
  await page.waitForTimeout(700)
  await page.evaluate(() => { (window as any).__shift = 0 })
  await nav.getByRole('link', { name: 'Stamps' }).click()
  await page.waitForTimeout(700)
  expect(await page.evaluate(() => (window as any).__shift), 'layout shift while the pill slides').toBe(0)
  const [i, l] = [await ind.boundingBox(), await nav.getByRole('link', { name: 'Stamps' }).boundingBox()]
  expect(Math.abs((i!.x + i!.width / 2) - (l!.x + l!.width / 2))).toBeLessThan(2)
  expect(await ind.evaluate((el) => getComputedStyle(el).left)).toBe('8px')
})
