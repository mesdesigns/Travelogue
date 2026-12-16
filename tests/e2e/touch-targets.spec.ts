import { expect, test, type Page } from '@playwright/test'

// Every tappable control must be at least MIN x MIN CSS px (Apple HIG 44pt; Material 48dp is the design target).
const MIN = 44

const d = new Date()
const iso = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const trip = {
  id: 't1', destination: 'Lisbon', code: 'LIS', start: iso(-1), end: iso(3), colorIndex: 3, createdAt: 1,
  activities: [
    { id: 'a1', title: 'Tram 28', date: iso(0), time: '10:00', category: 'sight', done: false },
    { id: 'a2', title: 'Pastel de nata', date: iso(0), category: 'food', done: false },
    { id: 'a3', title: 'Old stamp', date: iso(0), category: 'museum', done: true },
  ],
  ideas: [{ id: 'i1', title: 'Sunset viewpoint', category: 'nature' }],
  todos: [{ id: 'd1', title: 'Book tickets', done: false }, { id: 'd2', title: 'Pack', done: true }],
}
const booklet = { ...trip, id: 't2', destination: 'Porto', code: 'POR', start: iso(-30), end: iso(-26), booklet: { createdAt: 2 } }

/** Visible interactive elements smaller than MIN in either direction. */
async function offenders(page: Page) {
  return page.evaluate((min) => {
    const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=switch], [role=radio], [role=checkbox], [role=tab], [role=option], [tabindex]:not([tabindex="-1"])'
    const out: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('[inert],[aria-hidden="true"]')) continue
      if (el.matches('input[type=radio],input[type=checkbox]') && el.closest('label')) continue // the label is the target
      if (el.classList.contains('sr-only') || el.closest('.sr-only')) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      // a control inside a larger tappable ancestor (label / button / link) shares that target
      const host = el.parentElement?.closest('a[href], button, label, summary, [role=button], [role=radio], [role=option]')
      if (host) { const hr = host.getBoundingClientRect(); if (hr.width >= min && hr.height >= min) continue }
      if (r.width < min - 0.5 || r.height < min - 0.5) {
        const label = el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 24) || el.className.toString().slice(0, 40)
        out.push(`${el.tagName.toLowerCase()} "${label}" ${Math.round(r.width)}x${Math.round(r.height)}`)
      }
    }
    return out
  }, MIN)
}

const screens: Array<[string, string]> = [
  ['home', '/'], ['today', '/trip/t1'], ['planner', '/trip/t1/planner'], ['planner + ideas', '/trip/t1/planner?ideas=1'], ['stamps', '/trip/t1/stamps'],
  ['booklet create', '/trip/t1/booklet/new'], ['booklet', '/trip/t2/booklet'],
  ['settings', '/settings'], ['accessibility', '/settings/accessibility'], ['region & units', '/settings/language-units'], ['language', '/settings/language'],
  ['currency', '/settings/currency'], ['manage trips', '/settings/trips'], ['reminders', '/settings/reminders'], ['sync', '/settings/sync'],
  ['privacy', '/settings/privacy'], ['wipe', '/settings/privacy/wipe'], ['delete', '/settings/privacy/delete'], ['partner', '/settings/partner'],
  ['partner invite', '/settings/partner/invite'], ['help', '/settings/help'], ['about', '/settings/about'],
]

test.describe('touch targets are at least 44x44', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.addInitScript(([t, b]) => {
      localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t, b], selectedId: 't1' }))
    }, [trip, booklet])
  })
  for (const [name, route] of screens) {
    test(name, async ({ page }) => {
      await page.goto(`/#${route}`)
      await page.waitForTimeout(500)
      expect(await offenders(page)).toEqual([])
    })
  }
  test('add-trip sheet and its calendar', async ({ page }) => {
    await page.goto('/#/')
    await page.getByTestId('add-trip').click()
    await page.waitForTimeout(400)
    expect(await offenders(page)).toEqual([])
    await page.getByRole('button', { name: /date|when|dates/i }).first().click().catch(() => {})
    await page.waitForTimeout(300)
    expect(await offenders(page)).toEqual([])
  })
  test('add-activity sheet', async ({ page }) => {
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: 'Add activity' }).first().click()
    await page.waitForTimeout(400)
    expect(await offenders(page)).toEqual([])
  })
  test('onboarding', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: false })))
    await page.goto('/#/onboarding')
    await page.waitForTimeout(400)
    expect(await offenders(page)).toEqual([])
  })
})
