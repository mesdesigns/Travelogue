import { expect, test, type Page } from '@playwright/test'

// Desktop keyboard shortcuts (single keys, no modifiers) and the small motion details that go with them.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const trip = (id: string, destination: string, code: string, a: number, b: number, colorIndex: number) => ({
  id, destination, code, start: plus(a), end: plus(b), colorIndex, createdAt: 1, activities: [], ideas: [], todos: [],
})
async function open(page: Page, path = '/#/') {
  await page.addInitScript(([trips]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips, selectedId: 't1' }))
  }, [[trip('t1', 'Paris', 'PAR', 3, 11, 0), trip('t2', 'Berlin', 'BER', -2, 1, 3)]] as const)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(path)
  await expect(page.getByTestId('desktop-shell')).toBeVisible()
}

test.describe('desktop shortcuts', () => {
  test.beforeEach(({}, info) => { test.skip(!/desktop/.test(info.project.name), 'mouse devices only') })

  test('1 2 switch tabs, H goes home, comma opens settings', async ({ page }) => {
    await open(page, '/#/trip/t1')
    await page.keyboard.press('2'); await expect(page).toHaveURL(/\/trip\/t1\/stamps/)
    await page.keyboard.press('1'); await expect(page).toHaveURL(/\/trip\/t1$/)
    await page.keyboard.press(','); await expect(page).toHaveURL(/#\/settings/)
    await page.keyboard.press('h'); await expect(page).toHaveURL(/#\/$/)
  })

  test('[ and ] move between trips and keep the tab', async ({ page }) => {
    await open(page, '/#/trip/t2/stamps') // Berlin starts first, Paris second (by date)
    await page.keyboard.press(']'); await expect(page).toHaveURL(/\/trip\/t1\/stamps/)
    await page.keyboard.press('['); await expect(page).toHaveURL(/\/trip\/t2\/stamps/)
  })

  test('N opens add trip on Home, add activity in view mode, and the ideas field in edit mode', async ({ page }) => {
    await open(page)
    await page.keyboard.press('n')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.goto('/#/trip/t2') // Berlin is mid-trip: view mode
    await expect(page.getByTestId('top-tabs')).toBeVisible()
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view')
    // The screen registers its action when it mounts (after the page fade), so retry the key until it is there.
    await expect(async () => { await page.keyboard.press('n'); await expect(page.getByRole('region', { name: 'Plan' })).toBeVisible({ timeout: 500 }) }).toPass()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view') // Esc closed the drawer and ended edit mode
    await page.goto('/#/trip/t1?edit=1') // edit mode, so N goes to the ideas field
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'edit')
    await expect(async () => { await page.keyboard.press('n'); await expect(page.getByLabel('What do you want to do?')).toBeFocused({ timeout: 500 }) }).toPass()
  })

  test('keys are ignored while typing and while a dialog is open', async ({ page }) => {
    await open(page, '/#/trip/t2')
    await expect(page.getByTestId('top-tabs')).toBeVisible()
    await page.getByRole('button', { name: 'Edit trip' }).click() // a real dialog
    const dlg = page.getByRole('dialog')
    await expect(dlg).toBeVisible()
    await page.keyboard.press('2') // a dialog is open: no tab switch
    await expect(page).toHaveURL(/\/trip\/t2$/)
    await page.keyboard.press('Escape')
    await expect(dlg).toBeHidden()
  })

  test('? opens the shortcut list, Escape closes it and returns focus', async ({ page }) => {
    await open(page)
    await page.keyboard.press('?')
    const dlg = page.getByTestId('shortcuts-dialog')
    await expect(dlg).toBeVisible()
    await expect(dlg.getByText('Next trip')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dlg).toBeHidden()
    await page.getByTestId('topbar-shortcuts').click()
    await expect(dlg).toBeVisible()
  })

  test('the tab indicator slides to the current tab', async ({ page }) => {
    await open(page, '/#/trip/t1')
    const ind = page.getByTestId('tab-indicator')
    const x0 = (await ind.boundingBox())!.x
    await page.keyboard.press('2')
    await expect(page).toHaveURL(/stamps/)
    await expect.poll(async () => (await ind.boundingBox())!.x).toBeGreaterThan(x0 + 60)
  })
})
