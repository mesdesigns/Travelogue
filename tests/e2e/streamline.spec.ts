import { expect, test, type Page } from '@playwright/test'
import { useDrawerLayout } from '../helpers/viewport'

// Streamlining: reopen where you left off, a Continue shortcut on phone Home, layout merged into the accessibility page.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const trip = (id: string, destination: string, code: string, a: number, b: number, colorIndex: number) => ({
  id, destination, code, start: plus(a), end: plus(b), colorIndex, createdAt: 1, activities: [], ideas: [], todos: [],
})
async function open(page: Page, path = '/#/', settings: object = {}) {
  await page.addInitScript(([trips, s]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, ...(s as object) }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips, selectedId: 't1' }))
  }, [[trip('t1', 'Paris', 'PAR', 3, 11, 0), trip('t2', 'Berlin', 'BER', -2, 1, 3)], settings] as const)
  await page.goto(path)
}

/** Opening the app again: a new tab in the same browser profile (same localStorage), at the start address. */
async function relaunch(page: Page) {
  const next = await page.context().newPage()
  await next.goto('/#/')
  return next
}

test.describe('reopen where I left off', () => {
  test('a fresh launch returns to the last trip and tab', async ({ page }) => {
    await open(page, '/#/trip/t2/planner')
    await expect(page).toHaveURL(/\/trip\/t2\/planner/)
    const next = await relaunch(page)
    await expect(next).toHaveURL(/\/trip\/t2\/planner/)
  })

  test('off in settings: launch stays on Home', async ({ page }) => {
    await open(page, '/#/trip/t2/planner', { reopenLast: false })
    const next = await relaunch(page)
    await expect(next).toHaveURL(/#\/$/)
  })

  test('left on Home: a relaunch stays on Home', async ({ page }) => {
    await open(page, '/#/trip/t2/planner')
    await expect(page.getByRole('heading', { name: /Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/ }).first()).toBeVisible()
    await page.evaluate(() => { location.hash = '#/' })
    await expect(page).toHaveURL(/#\/$/)
    const next = await relaunch(page)
    await expect(next).toHaveURL(/#\/$/)
  })

  test('tapping back to Home inside the app is not redirected', async ({ page }) => {
    await open(page, '/#/trip/t2/planner')
    await expect(page.getByRole('heading', { name: /Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/ }).first()).toBeVisible() // the launch navigation has finished
    await page.evaluate(() => { location.hash = '#/' })
    await expect(page).toHaveURL(/#\/$/)
  })

  test('a concluded or deleted trip is not reopened', async ({ page }) => {
    await open(page, '/#/trip/t2')
    await expect(page.getByText('Nothing planned for this day')).toBeVisible() // the launch navigation has finished
    await page.evaluate(() => localStorage.setItem('travelogue-v2-last-place', JSON.stringify({ id: 'gone', tab: 'today' })))
    const next = await relaunch(page)
    await expect(next).toHaveURL(/#\/$/)
  })
})

test('layout lives on the accessibility page; the old address still works', async ({ page }) => {
  await open(page, '/#/settings/layout')
  await expect(page).toHaveURL(/settings\/accessibility/)
  await expect(page.getByTestId('layout-description')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Largest' })).toBeVisible()
})

test('phone Home has no Continue button, the wheel is the way into a trip', async ({ page }) => {
  await useDrawerLayout(page)
  await open(page, '/#/')
  await expect(page.getByTestId('continue')).toHaveCount(0)
  await expect(page.getByText('Continue', { exact: true })).toHaveCount(0)
})
