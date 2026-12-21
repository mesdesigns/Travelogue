import { test, expect } from '@playwright/test'

// The app name in the Home header must be readable in full on a small phone: shrinking it with an ellipsis hides the brand.
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const trip = { id: 't1', destination: 'Lisbon', code: 'LIS', start: day(-1), end: day(3), colorIndex: 3, createdAt: 1, activities: [], ideas: [], todos: [] }

for (const textSize of ['default', 'largest']) {
  test(`Home title is not cut off at 375px, text size ${textSize}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.addInitScript(([ts, t]) => {
      localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, textSize: ts, layoutMode: 'mobile' }))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
    }, [textSize, trip] as const)
    await page.goto('/#/'); await page.waitForTimeout(400)
    const title = page.getByRole('heading', { level: 1, name: 'Travelogue' })
    const box = await title.evaluate((el) => ({ clipped: el.scrollWidth > el.clientWidth, text: getComputedStyle(el).textOverflow }))
    expect(box.clipped, 'title text is wider than its box (ellipsis)').toBe(false)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}
