import { test, expect } from '@playwright/test'

// Every piece of text must follow the Text size setting (no fixed-px font sizes), including inputs, which stay >= 16px for iOS.
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const trip = { id: 't1', destination: 'Lisbon', code: 'LIS', start: day(-1), end: day(3), colorIndex: 3, createdAt: 1, activities: [{ id: 'a1', title: 'Tram 28', date: day(0), time: '10:00', category: 'sight', done: false }], ideas: [], todos: [] }
const sizeOf = async (page: import('@playwright/test').Page, sel: string) =>
  page.locator(sel).first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))

for (const [route, sel] of [['/', 'text=LIS >> nth=0'], ['/settings', 'text=Accessibility >> nth=0'], ['/trip/t1', 'text=Tram 28 >> nth=0']] as const) {
  test(`text on ${route} grows with the Text size setting`, async ({ page }) => {
    const sizes: number[] = []
    for (const textSize of ['default', 'largest']) {
      await page.addInitScript(([ts, t]) => {
        localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, textSize: ts }))
        localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
      }, [textSize, trip] as const)
      await page.goto(`/#${route}`); await page.reload(); await page.waitForTimeout(300)
      sizes.push(await sizeOf(page, sel))
    }
    expect(sizes[1] / sizes[0]).toBeGreaterThan(1.25)
  })
}

test('no visible text keeps a fixed pixel size at Largest', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, textSize: 'largest' }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, trip)
  for (const r of ['/', '/trip/t1', '/trip/t1/planner', '/settings']) {
    await page.goto(`/#${r}`); await page.waitForTimeout(300)
    const fixed = await page.evaluate(() => [...document.querySelectorAll('h1, h2, span, p')].filter((e) => !e.children.length && (e as HTMLElement).innerText?.trim())
      .map((e) => [e.textContent!.trim().slice(0, 20), parseFloat(getComputedStyle(e).fontSize)] as const).filter(([, px]) => [15, 22, 28, 30].includes(px)))
    expect(fixed, r).toEqual([])
  }
})

test('Largest text never makes a screen scroll sideways', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, textSize: 'largest' }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, trip)
  for (const r of ['/', '/trip/t1', '/trip/t1/planner', '/trip/t1/stamps', '/settings', '/settings/accessibility']) {
    await page.goto(`/#${r}`); await page.waitForTimeout(300)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), r).toBeLessThanOrEqual(0)
  }
})
