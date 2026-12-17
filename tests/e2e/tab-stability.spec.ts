import { expect, test, type Page } from '@playwright/test'

const d = new Date()
const iso = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const trip = {
  id: 't1', destination: 'Lisbon', code: 'LIS', start: iso(-1), end: iso(3), colorIndex: 3, createdAt: 1,
  activities: [{ id: 'a1', title: 'Tram 28', date: iso(0), time: '10:00', category: 'sight', done: false }],
  ideas: [], todos: [],
}

const box = async (p: Page, sel: string) => {
  const b = await p.locator(sel).first().boundingBox()
  if (!b) throw new Error(`no box for ${sel}`)
  return { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }
}

test('header and bottom nav do not move or remount when switching tabs', async ({ page }) => {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
  }, trip)
  await page.goto('/#/trip/t1')
  const nav = page.getByRole('navigation', { name: 'Trip navigation' })
  await expect(nav).toBeVisible()
  await page.waitForTimeout(300)

  // Mark the live DOM nodes: if a tab switch remounts the shell, the marks disappear.
  await page.evaluate(() => {
    ;(document.querySelector('nav[aria-label="Trip navigation"]') as any).__mark = 1
    ;(document.querySelector('header') as any).__mark = 1
  })

  const read = async () => ({
    back: await box(page, 'header button'),
    badge: await box(page, 'header > span'),
    nav: await box(page, 'nav[aria-label="Trip navigation"]'),
    action: await box(page, 'nav[aria-label="Trip navigation"] > button'),
  })
  const base = await read()

  for (const name of ['Planner', 'Stamps', 'Today', 'Stamps', 'Planner']) {
    await nav.getByRole('link', { name }).click()
    await expect(nav.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await page.waitForTimeout(250)
    expect(await read(), `after switching to ${name}`).toEqual(base)
    expect(await page.evaluate(() => [(document.querySelector('nav[aria-label="Trip navigation"]') as any).__mark, (document.querySelector('header') as any).__mark]), `shell remounted on ${name}`).toEqual([1, 1])
  }
})

test('the page never goes blank between tabs (no frame without a header)', async ({ page }) => {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
  }, trip)
  await page.goto('/#/trip/t1')
  await expect(page.getByRole('navigation', { name: 'Trip navigation' })).toBeVisible()
  await page.evaluate(() => {
    ;(window as any).__blank = 0
    const tick = () => { if (!document.querySelector('header') || !document.querySelector('nav[aria-label="Trip navigation"]')) (window as any).__blank++; requestAnimationFrame(tick) }
    tick()
  })
  const nav = page.getByRole('navigation', { name: 'Trip navigation' })
  for (const name of ['Planner', 'Stamps', 'Today']) { await nav.getByRole('link', { name }).click(); await page.waitForTimeout(300) }
  expect(await page.evaluate(() => (window as any).__blank)).toBe(0)
})
