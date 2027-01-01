import { test, expect, type Page } from '@playwright/test'

// Developer mode (hidden, unlocked by tapping the version in About 7 times) + the test sandbox: the sandbox lives under its own storage keys;
// the real app is untouched and always one tap away.
const TRIPS = 'travelogue-v2-trips'
const SETTINGS = 'travelogue-v2-settings'
const real = { version: 1, trips: [{ id: 'r1', destination: 'Oslo', code: 'OSL', start: '2026-10-08', end: '2026-10-12', colorIndex: 0, activities: [], ideas: [], todos: [], createdAt: 1 }], selectedId: null }

async function seedReal(page: Page) {
  await page.addInitScript(([s, t, r]) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem(s as string, JSON.stringify({ onboarded: true }))
    localStorage.setItem(t as string, r as string)
  }, [SETTINGS, TRIPS, JSON.stringify(real)] as const)
}

async function unlock(page: Page) {
  await page.goto('/#/settings/about')
  await expect(page.getByTestId('version-row')).toBeVisible()
  for (let i = 0; i < 3; i++) await page.getByTestId('version-row').click()
  await expect(page.getByText(/more taps?/)).toHaveCount(0) // silent for the first three taps
  await page.getByTestId('version-row').click()
  await expect(page.getByText('3 more taps to become a developer.')).toBeVisible()
  for (let i = 0; i < 3; i++) await page.getByTestId('version-row').click()
  await expect(page.getByText('You are now a developer', { exact: false })).toBeVisible()
}

test('developer options are hidden until the version is tapped seven times, and can be hidden again', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seedReal(page)
  await page.goto('/#/settings')
  // wait for the screen: an address change while it is still loading is overridden by that first navigation
  await expect(page.getByRole('heading', { level: 1, name: 'You' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Developer options' })).toHaveCount(0)
  await unlock(page)
  await page.goto('/#/settings')
  await page.getByRole('link', { name: 'Developer options' }).click()
  await page.getByTestId('dev-hide').click()
  await expect(page.getByRole('link', { name: 'Developer options' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('link', { name: 'Developer options' })).toHaveCount(0)
})

test('sandbox: enter from Developer options, real data untouched, back to my trips', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seedReal(page)
  await unlock(page)
  await page.goto('/#/settings')
  await page.getByRole('link', { name: 'Developer options' }).click()
  await page.getByTestId('enter-sandbox').click()

  await expect(page.getByTestId('sandbox-badge')).toBeVisible()
  await expect(page.locator('[aria-label^="Lisbon"]').first()).toBeVisible()
  await expect(page.locator('[aria-label^="Oslo"]')).toHaveCount(0)
  // The real storage is byte-for-byte what it was; the sandbox wrote to its own keys.
  expect(await page.evaluate((k) => localStorage.getItem(k), TRIPS)).toBe(JSON.stringify(real))
  expect(await page.evaluate(() => localStorage.getItem('travelogue-v2-trips-demo'))).toContain('Lisbon')

  await page.getByTestId('sandbox-exit').click()
  await expect(page.getByTestId('sandbox-badge')).toHaveCount(0)
  await expect(page.locator('[aria-label^="Oslo"]').first()).toBeVisible()
  await expect(page.locator('[aria-label^="Lisbon"]')).toHaveCount(0)
  expect(await page.evaluate((k) => localStorage.getItem(k), TRIPS)).toBe(JSON.stringify(real))
})

test('an empty sandbox starts blank (onboarding) and leaves the real data alone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seedReal(page)
  await page.addInitScript(() => { if (!localStorage.getItem('__mode')) { localStorage.setItem('__mode', '1'); localStorage.setItem('travelogue-v2-mode', 'demo-empty') } })
  await page.goto('/')
  await expect(page.getByTestId('sandbox-badge')).toBeVisible()
  await expect(page.locator('[aria-label^="Lisbon"]')).toHaveCount(0)
  await expect(page.locator('[aria-label^="Oslo"]')).toHaveCount(0)
  expect(await page.evaluate((k) => localStorage.getItem(k), TRIPS)).toBe(JSON.stringify(real))
  await page.getByTestId('sandbox-exit').click()
  await expect(page.locator('[aria-label^="Oslo"]').first()).toBeVisible()
})

test('sandbox survives a reload, and reset starts it over', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); localStorage.setItem('travelogue-v2-mode', 'demo') } })
  await page.goto('/')
  await expect(page.getByTestId('sandbox-badge')).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('sandbox-badge')).toBeVisible()
  // Home has to be on screen before the hash is changed: under load the router's first navigation would otherwise overrule it.
  await expect(page.locator('[aria-label^="Lisbon"]').first()).toBeVisible()
  await page.goto('/#/settings/developer')
  await page.getByTestId('reset-sandbox').click()
  await expect(page.getByTestId('sandbox-badge')).toBeVisible()
  await expect(page.locator('[aria-label^="Lisbon"]').first()).toBeVisible()
})
