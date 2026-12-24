import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Fixture trip (test data only, never shipped).
const today = new Date()
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const plus = (n: number) => { const d = new Date(today); d.setDate(d.getDate() + n); return iso(d) }
const trip = {
  id: 't1', destination: 'Lisbon', code: 'LIS', start: plus(-1), end: plus(3), colorIndex: 3, createdAt: 1,
  activities: [
    { id: 'a1', title: 'Tram 28', date: plus(0), time: '10:00', category: 'sight', done: false },
    { id: 'a2', title: 'Pastel de nata', date: plus(0), category: 'food', done: false },
  ],
  ideas: [{ id: 'i1', title: 'Sunset at the viewpoint', category: 'nature' }],
  todos: [{ id: 'd1', title: 'Book tickets', done: false }],
}
const done = { ...trip, id: 't2', destination: 'Porto', code: 'POR', booklet: { createdAt: 2 }, start: plus(-30), end: plus(-26) }

const routes = [
  '/', '/trip/t1', '/trip/t1/planner', '/trip/t1/stamps', '/trip/t3/booklet/new', '/trip/t2/booklet',
  '/settings', '/settings/accessibility', '/settings/language', '/settings/trips',
  '/settings/privacy', '/settings/privacy/wipe',
  '/settings/help', '/settings/about', '/settings/layout',
]

// Contrast is judged on the screen at rest: with reduced motion nothing is still fading in when a slow machine gets there.
test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }) })

test.describe('axe-core accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(([t, d, c]) => {
      localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t, d, c], selectedId: 't1' }))
    }, [trip, done, { ...trip, id: 't3', destination: 'Faro', code: 'FAR', start: plus(-12), end: plus(-8) }])
  })
  for (const r of routes) {
    test(`no violations on ${r}`, async ({ page }) => {
      await page.goto(`/#${r}`)
      await page.waitForTimeout(400)
      // The wheel fades cards that are two steps away on purpose (opacity 0.4, depth effect); only the selected card is a reading target.
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).exclude('[role=option][aria-selected=false]').analyze()
      expect(res.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
    })
  }
  for (const r of ['/splash', '/onboarding']) {
    test(`no violations on ${r} (not onboarded)`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: false })))
      await page.goto(`/#${r}`)
      await page.waitForTimeout(300)
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      expect(res.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
    })
  }
})

// The same screens in the desktop layout (top bar with trip switcher and tabs, settings column) and the tablet layout.
for (const layoutMode of ['desktop', 'tablet'] as const) {
  test.describe(`axe-core accessibility, ${layoutMode} layout`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 1000 })
      await page.addInitScript(([t, d, mode]) => {
        localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: mode }))
        localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t, d], selectedId: 't1' }))
      }, [trip, done, layoutMode] as const)
    })
    for (const r of ['/', '/trip/t1', '/trip/t1/planner', '/trip/t1/stamps', '/settings', '/settings/accessibility', '/settings/layout', '/settings/privacy/files']) {
      test(`no violations on ${r}`, async ({ page }) => {
        await page.goto(`/#${r}`)
        await page.waitForTimeout(400)
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).exclude('[role=option][aria-selected=false]').analyze()
        expect(res.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
      })
    }
  })
}
