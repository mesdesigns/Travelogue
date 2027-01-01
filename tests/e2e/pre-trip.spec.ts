import { expect, test, type Page } from '@playwright/test'

const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const trip = () => ({ id: 't1', destination: 'Paris', code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 0, createdAt: 1, activities: [], ideas: [], todos: [{ id: 'd1', title: 'Pack clothes', done: false }, { id: 'd2', title: 'Book seats', done: false }] })

async function seed(page: Page, settings: Record<string, unknown> = {}) {
  await page.addInitScript(({ t, s }) => {
    if (!localStorage.getItem('travelogue-v2-settings')) {
      localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, ...s }))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
    }
    const real = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if ((window as any).__full && k === 'travelogue-v2-trips') throw new DOMException('full', 'QuotaExceededError')
      real.call(this, k, v)
    }
  }, { t: trip(), s: settings })
}

test('a change that could not be saved is said out loud, with a way to export, until saving works again', async ({ page }) => {
  await seed(page)
  await page.goto('/#/trip/t1')
  const box = page.getByRole('checkbox', { name: /Pack clothes/ })
  const warning = page.getByRole('alert').filter({ hasText: 'Not saved' })
  await expect(box).toBeVisible()
  await expect(warning).toHaveCount(0)
  await page.evaluate(() => { (window as any).__full = true })
  await box.click()
  await expect(warning).toBeVisible()
  const download = page.waitForEvent('download')
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }))
  await warning.getByRole('button', { name: 'Export a backup' }).click()
  await download
  await warning.getByRole('button', { name: 'Make smaller' }).click()
  await page.getByRole('button', { name: 'Back' }).click({ trial: true }) // the way out to free space is not covered
  await expect(warning.getByRole('button', { name: 'Not saved' })).toBeVisible()
  await page.evaluate(() => { (window as any).__full = false })
  await page.getByRole('checkbox', { name: /Book seats/ }).click() // another to-do: the ticked one has left the list by now
  await expect(warning).toHaveCount(0)
})

const account = { account: { name: 'me@example.test', server: 'https://example.test' } }

test('sync settings offer no switch that does nothing', async ({ page }) => {
  await seed(page, account)
  await page.goto('/#/settings/sync')
  await expect(page.getByRole('switch', { name: /Sync automatically/ })).toBeVisible()
  await expect(page.getByRole('switch', { name: /Automatic backups/ })).toHaveCount(0)
  await expect(page.getByRole('switch', { name: /Wi-Fi only/ })).toHaveCount(0) // this browser cannot tell Wi-Fi from mobile data
})

test('Wi-Fi only is offered where the browser can tell which connection it has', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => Object.assign(new EventTarget(), { type: 'wifi' }) }))
  await seed(page, account)
  await page.goto('/#/settings/sync')
  await expect(page.getByRole('switch', { name: /Wi-Fi only/ })).toBeVisible()
})
