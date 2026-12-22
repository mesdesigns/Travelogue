import { test, expect } from '@playwright/test'

// Debug mode + demo sandbox: the demo lives under its own storage keys; the real app is untouched and always one tap away.
const TRIPS = 'travelogue-v2-trips'
const SETTINGS = 'travelogue-v2-settings'
const real = { version: 1, trips: [{ id: 'r1', destination: 'Oslo', code: 'OSL', start: '2026-10-08', end: '2026-10-12', colorIndex: 0, activities: [], ideas: [], todos: [], createdAt: 1 }], selectedId: null }

test('demo mode: enter from Debug, real data untouched, back to my trips', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(([s, t, r]) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem(s as string, JSON.stringify({ onboarded: true }))
    localStorage.setItem(t as string, r as string)
  }, [SETTINGS, TRIPS, JSON.stringify(real)] as const)
  await page.goto('/#/settings/about')
  await expect(page.getByRole('link', { name: 'Debug' })).toHaveCount(0) // hidden until debug mode is on
  await page.getByTestId('debug-toggle').click()
  await page.goto('/#/settings')
  await page.getByRole('link', { name: 'Debug' }).click()
  await page.getByTestId('enter-demo').click()

  await expect(page.getByTestId('demo-badge')).toBeVisible()
  await expect(page.locator('[aria-label^="Lisbon"]').first()).toBeVisible()
  await expect(page.locator('[aria-label^="Oslo"]')).toHaveCount(0)
  // The real storage is byte-for-byte what it was; the demo wrote to its own keys.
  expect(await page.evaluate((k) => localStorage.getItem(k), TRIPS)).toBe(JSON.stringify(real))
  expect(await page.evaluate(() => localStorage.getItem('travelogue-v2-trips-demo'))).toContain('Lisbon')

  await page.getByTestId('demo-exit').click()
  await expect(page.getByTestId('demo-badge')).toHaveCount(0)
  await expect(page.locator('[aria-label^="Oslo"]').first()).toBeVisible()
  await expect(page.locator('[aria-label^="Lisbon"]')).toHaveCount(0)
  expect(await page.evaluate((k) => localStorage.getItem(k), TRIPS)).toBe(JSON.stringify(real))
})

test('demo mode survives a reload, and reset starts it over', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); localStorage.setItem('travelogue-v2-mode', 'demo') } })
  await page.goto('/')
  await expect(page.getByTestId('demo-badge')).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('demo-badge')).toBeVisible()
  // Home has to be on screen before the hash is changed: under load the router's first navigation would otherwise overrule it.
  await expect(page.locator('[aria-label^="Lisbon"]').first()).toBeVisible()
  await page.goto('/#/settings/debug')
  await page.getByTestId('reset-demo').click()
  await expect(page.getByTestId('demo-badge')).toBeVisible()
  await expect(page.locator('[aria-label^="Lisbon"]').first()).toBeVisible()
})
