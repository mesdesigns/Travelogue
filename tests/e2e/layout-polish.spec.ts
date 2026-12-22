import { expect, test, type Page } from '@playwright/test'

const SETTINGS_KEY = 'travelogue-v2-settings'
const trip = (id: string, destination: string, code: string, color: string, shared = false) => ({
  id, destination, code, start: '2030-05-01', end: '2030-05-04', colorIndex: 0, color, activities: [], ideas: [], todos: [], createdAt: 1, ...(shared ? { shared: true } : {}),
})
const PIC = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='

async function seed(page: Page, settings: object, trips: unknown[] = []) {
  await page.addInitScript(([s, tr]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify(s))
    if ((tr as unknown[]).length) localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: tr, selectedId: null }))
  }, [settings, trips] as const)
}

test('onboarding paints the whole window dark, never a dark strip on a light page', async ({ page }) => {
  await page.goto('/#/onboarding')
  await expect(page.getByPlaceholder('Username')).toBeVisible()
  const { main, vw, scrollW } = await page.evaluate(() => ({ main: document.querySelector('main')!.getBoundingClientRect().width, vw: innerWidth, scrollW: document.documentElement.scrollWidth }))
  expect(Math.round(main)).toBe(vw)
  expect(scrollW).toBeLessThanOrEqual(vw)
})

test('settings: connected account says "Connected to server", not the server address', async ({ page }) => {
  await seed(page, { onboarded: true, account: { name: 'a@b.c', server: 'abcdefghij.supabase.co' } })
  await page.goto('/#/settings')
  await expect(page.getByTestId('server-label')).toHaveText('Connected to server')
  await expect(page.getByText('supabase')).toHaveCount(0)
})

test('trips & colors page lists the colors trips wear and offers the mixer', async ({ page }) => {
  await seed(page, { onboarded: true, customColors: ['#2a4d8f'] }, [trip('a', 'Lisbon', 'LIS', '#2a4d8f'), trip('b', 'Paris', 'PAR', '#be123c')])
  await page.goto('/#/settings/trips')
  await expect(page.getByRole('heading', { level: 1, name: 'Trips & colors' })).toBeVisible()
  const usage = page.getByTestId('color-usage')
  await expect(usage).toContainText('Lisbon')
  await expect(usage).toContainText('Paris')
  await expect(page.getByTestId('color-custom')).toBeVisible()
})

test('partner picture shows on shared trips and in the settings menu', async ({ page }) => {
  await seed(page, { onboarded: true, account: { name: 'a@b.c', server: 'x.example.com' }, partner: { name: 'Sam', avatar: PIC } }, [trip('a', 'Lisbon', 'LIS', '#2a4d8f', true)])
  await page.goto('/#/trip/a')
  await expect(page.getByTestId('partner-avatar-small').first()).toBeVisible()
  await page.goto('/#/settings')
  await expect(page.getByTestId('partner-avatar-small').first()).toBeAttached()
})

test('the travel partner sits inside the profile card, not in the menu', async ({ page }) => {
  await seed(page, { onboarded: true, account: { name: 'a@b.c', server: 'x.example.com' }, partner: { name: 'Sam', avatar: PIC } })
  await page.goto('/#/settings')
  const link = page.getByTestId('partner-link')
  await expect(link).toContainText('Sam')
  await expect(page.getByRole('link', { name: 'Travel partner' })).toHaveCount(0)
  await link.click()
  await expect(page).toHaveURL(/#\/settings\/partner/)
})

test('settings: the passport and account cards sit side by side on a wide desktop window', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seed(page, { onboarded: true, layoutMode: 'desktop' })
  await page.goto('/#/settings')
  const a = await page.getByTestId('passport-card').boundingBox()
  const b = await page.getByTestId('not-backed-up').boundingBox()
  expect(a && b && b.x > a.x + a.width - 1).toBeTruthy()
})
