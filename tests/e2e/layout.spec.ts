import { expect, test, type Page } from '@playwright/test'

// Layout modes: Auto follows the device (mobile / tablet / desktop), or the person picks one in Settings -> Layout.
// Figma: desktop/* (sidebar shell, top bar with tabs, settings as three columns).
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const trip = (id: string, destination: string, code: string, a: number, b: number, colorIndex: number) => ({
  id, destination, code, start: plus(a), end: plus(b), colorIndex, createdAt: 1, activities: [], ideas: [], todos: [],
})
async function seed(page: Page, settings: Record<string, unknown> = {}) {
  await page.addInitScript(([s, trips]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, ...(s as object) }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips, selectedId: 't1' }))
  }, [settings, [trip('t1', 'Paris', 'PAR', 3, 11, 0), trip('t2', 'Berlin', 'BER', -2, 1, 3)]] as const)
}
const layoutOf = (page: Page) => page.evaluate(() => document.documentElement.dataset.layout)
const sidebar = (page: Page) => page.getByRole('complementary', { name: 'Sidebar' })

test.describe('auto: the layout follows the device', () => {
  // Auto also looks at the pointer (a finger means touch screen), so the size checks run with a mouse.
  test.beforeEach(({}, info) => { test.skip(!/desktop/.test(info.project.name), 'mouse devices only') })

  test('desktop window: sidebar with the trips, no dock', async ({ page }) => {
    await seed(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/#/')
    expect(await layoutOf(page)).toBe('desktop')
    await expect(sidebar(page)).toBeVisible()
    await expect(sidebar(page).getByRole('link', { name: /Paris/ })).toBeVisible()
    await expect(sidebar(page).getByRole('link', { name: /Berlin/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Trips', level: 1 })).toBeVisible()
    await page.getByTestId('sidebar-trip').filter({ hasText: 'Paris' }).click()
    await expect(page).toHaveURL(/#\/trip\/t1$/)
    await expect(page.getByTestId('top-tabs').getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByTestId('dock')).toHaveCount(0) // the tabs live in the top bar
    await page.getByTestId('top-tabs').getByRole('link', { name: 'Planner' }).click()
    await expect(page).toHaveURL(/planner$/)
    await expect(page.getByRole('region', { name: 'Ideas' })).toBeVisible()
  })

  test('medium window: a roomier single column, dock, no sidebar', async ({ page }) => {
    await seed(page)
    await page.setViewportSize({ width: 820, height: 1000 })
    await page.goto('/#/trip/t1')
    expect(await layoutOf(page)).toBe('tablet')
    await expect(sidebar(page)).toHaveCount(0)
    await expect(page.getByTestId('dock')).toBeVisible()
    const main = (await page.getByRole('main').boundingBox())!
    expect(main.width).toBeGreaterThan(560) // wider than the phone column
    expect(main.width).toBeLessThanOrEqual(760)
  })

  test('narrow window: the phone layout', async ({ page }) => {
    await seed(page)
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/#/')
    expect(await layoutOf(page)).toBe('mobile')
    await expect(sidebar(page)).toHaveCount(0)
    const main = (await page.getByRole('main').boundingBox())!
    expect(main.width).toBeLessThanOrEqual(390)
  })

  test('resizing the window switches the layout live', async ({ page }) => {
    await seed(page)
    await page.setViewportSize({ width: 1300, height: 900 })
    await page.goto('/#/')
    await expect(sidebar(page)).toBeVisible()
    await page.setViewportSize({ width: 800, height: 900 })
    await expect.poll(() => layoutOf(page)).toBe('tablet')
    await expect(sidebar(page)).toHaveCount(0)
    await page.setViewportSize({ width: 400, height: 900 })
    await expect.poll(() => layoutOf(page)).toBe('mobile')
  })
})

test.describe('Settings -> Layout', () => {
  test('sits right under Accessibility, with Auto selected by default', async ({ page }) => {
    await seed(page)
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/#/settings')
    await expect(page.getByRole('link', { name: 'Accessibility' })).toBeVisible()
    const names = (await page.getByRole('main').getByRole('link').allInnerTexts()).map((n) => n.trim())
    expect(names).toContain('Layout')
    expect(names.indexOf('Layout')).toBe(names.indexOf('Accessibility') + 1)
    await page.getByRole('link', { name: 'Layout' }).click()
    await expect(page.getByRole('heading', { name: 'Layout', level: 1 })).toBeVisible()
    const group = page.getByRole('radiogroup', { name: 'Layout mode' })
    await expect(group.getByRole('radio')).toHaveCount(4)
    await expect(group.getByRole('radio', { name: 'Auto' })).toBeChecked()
    await expect(page.getByTestId('layout-description')).toContainText('Mobile right now')
  })

  test('choosing Desktop on a small screen switches at once and is remembered', async ({ page }) => {
    await seed(page)
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/#/settings/layout')
    expect(await layoutOf(page)).toBe('mobile')
    await page.getByRole('radio', { name: 'Desktop' }).check({ force: true })
    expect(await layoutOf(page)).toBe('desktop')
    await expect(sidebar(page)).toBeVisible()
    await page.reload()
    expect(await layoutOf(page)).toBe('desktop')
    await expect(page.getByRole('radio', { name: 'Desktop' })).toBeChecked()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-settings')!).layoutMode)).toBe('desktop')
  })

  test('choosing Mobile on a big screen gives the phone layout; Auto goes back', async ({ page }) => {
    await seed(page, { layoutMode: 'mobile' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/#/trip/t1')
    expect(await layoutOf(page)).toBe('mobile')
    await expect(sidebar(page)).toHaveCount(0)
    await expect(page.getByTestId('dock')).toBeVisible()
    const main = (await page.getByRole('main').boundingBox())!
    expect(main.width).toBeLessThanOrEqual(480)
    await page.goto('/#/settings/layout')
    await page.getByRole('radio', { name: 'Tablet' }).check({ force: true })
    expect(await layoutOf(page)).toBe('tablet')
    await page.getByRole('radio', { name: 'Auto' }).check({ force: true })
    await expect.poll(() => layoutOf(page)).not.toBe('mobile')
  })

  test('is reachable with the keyboard (arrow keys move the choice)', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit does not tab to radios by default')
    await seed(page)
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/#/settings/layout')
    await page.getByRole('radio', { name: 'Auto' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('radio', { name: 'Mobile' })).toBeChecked()
  })
})

test.describe('desktop layout (forced, so it runs on every device)', () => {
  test.beforeEach(async ({ page }) => { await seed(page, { layoutMode: 'desktop' }); await page.setViewportSize({ width: 1440, height: 1024 }) })

  test('settings are three columns: sidebar, menu, page', async ({ page }) => {
    await page.goto('/#/settings')
    await expect(page.getByTestId('settings-column')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible()
    await page.getByTestId('settings-column').getByRole('link', { name: 'Accessibility' }).click()
    await expect(page.getByRole('heading', { name: 'Accessibility', level: 1 })).toBeVisible()
    await expect(page.getByTestId('settings-column').getByRole('link', { name: 'Accessibility' })).toHaveClass(/router-link-active/)
    const menu = (await page.getByTestId('settings-column').boundingBox())!
    const content = (await page.getByRole('main').boundingBox())!
    expect(content.x).toBeGreaterThanOrEqual(menu.x + menu.width)
    expect(content.width).toBeLessThanOrEqual(640 + 1)
    await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0) // the menu is the way around
  })

  test('a screen one level down keeps a back button', async ({ page }) => {
    await page.goto('/#/settings/privacy/files')
    await expect(page.getByRole('button', { name: 'Back' })).toBeVisible()
  })

  test('the sidebar marks where you are and Settings leads to the profile', async ({ page }) => {
    await page.goto('/#/')
    await expect(page.getByTestId('sidebar-all-trips')).toHaveAttribute('aria-current', 'page')
    await page.getByTestId('sidebar-settings').click()
    await expect(page).toHaveURL(/#\/settings$/)
    await expect(page.getByTestId('sidebar-settings')).toHaveAttribute('aria-current', 'page')
  })

  test('intro screens stay a focused column without the sidebar', async ({ page }) => {
    await page.goto('/#/welcome')
    await expect(sidebar(page)).toHaveCount(0)
  })

  test('a new person sees the intro without the sidebar; once set up the sidebar is there', async ({ page }) => {
    await page.goto('/#/')
    await expect(sidebar(page)).toBeVisible()
    await page.evaluate(() => localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: false, layoutMode: 'desktop' })))
    await page.reload()
    await expect(page.getByTestId('app-logo')).toBeVisible()
    await expect(sidebar(page)).toHaveCount(0)
  })
})
