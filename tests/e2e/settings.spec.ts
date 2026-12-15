import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

const SETTINGS = 'travelogue-v2-settings'
const TRIPS = 'travelogue-v2-trips'

const trip = (id: string, destination: string, over: Record<string, unknown> = {}) => ({
  id, destination, code: destination.slice(0, 3).toUpperCase(), start: '2026-10-08', end: '2026-10-12', colorIndex: 0,
  activities: [], ideas: [], todos: [], createdAt: 1, ...over,
})

async function seed(page: Page, opts: { trips?: unknown[]; settings?: Record<string, unknown> } = {}) {
  await page.addInitScript(([s, t, o]) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem(s as string, JSON.stringify({ onboarded: true, ...(o as { settings?: object }).settings }))
    if ((o as { trips?: unknown[] }).trips) localStorage.setItem(t as string, JSON.stringify({ version: 1, trips: (o as { trips: unknown[] }).trips, selectedId: null }))
  }, [SETTINGS, TRIPS, opts] as const)
}
const stored = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)

async function hold(page: Page, name: string | RegExp, ms = 1700) {
  const b = page.getByRole('button', { name })
  const box = (await b.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(ms)
  await page.mouse.up()
}

test('menu links every settings screen', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings')
  for (const [name, heading] of [['Accessibility', 'Accessibility'], ['Region & units', 'Region & units'], ['Reminders', 'Reminders'], ['Sync & backup', 'Sync & backup'], ['Privacy & Data', 'Privacy & Data'], ['Help', 'Help'], ['About', 'About'], ['Manage trips', 'Manage trips']]) {
    await page.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  }
})

test('reduce motion is a switch and persists across reload', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings/accessibility')
  const sw = page.getByRole('switch', { name: 'Reduce motion' })
  await expect(sw).toHaveAttribute('aria-checked', 'false')
  await sw.focus(); await page.keyboard.press('Space')
  await expect(sw).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('html')).toHaveClass(/reduce-motion/)
  await page.reload()
  await expect(page.getByRole('switch', { name: 'Reduce motion' })).toHaveAttribute('aria-checked', 'true')
  expect((await stored(page, SETTINGS)).reduceMotion).toBe(true)
})

test('text size radiogroup: arrow keys select and apply the scale', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings/accessibility')
  const group = page.getByRole('radiogroup', { name: 'Text size' })
  await expect(group.getByRole('radio', { name: 'Default', exact: true })).toBeChecked()
  await group.getByRole('radio', { name: 'Default', exact: true }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(group.getByRole('radio', { name: 'Large', exact: true })).toBeChecked()
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--app-font-scale'))).toBe('115%')
  await page.keyboard.press('ArrowDown')
  await expect(group.getByRole('radio', { name: 'Largest', exact: true })).toBeChecked()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Largest', exact: true })).toBeChecked()
})

test('region & units: pickers store the choice and the row shows it', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings/language-units')
  await page.getByRole('link', { name: /Currency/ }).click()
  await page.getByText('Swiss franc (CHF)', { exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('link', { name: /Currency\s*CHF/ })).toBeVisible()
  await page.getByRole('link', { name: /Language/ }).click()
  await page.getByText('Deutsch', { exact: true }).click()
  expect((await stored(page, SETTINGS)).language).toBe('de')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('switch', { name: '24-hour time' }).click()
  await page.getByText('Miles', { exact: true }).click()
  await page.getByText('Sunday', { exact: true }).click()
  const s = await stored(page, SETTINGS)
  expect([s.currency, s.hour24, s.distance, s.weekStart]).toEqual(['CHF', false, 'mi', 'sunday'])
})

test('reminders: master off hides the other reminder controls', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings/reminders')
  await expect(page.getByRole('switch')).toHaveCount(5)
  await page.getByRole('switch', { name: 'Reminders' }).click()
  await expect(page.getByRole('switch')).toHaveCount(1)
  await expect(page.getByText('Turn on reminders to choose what you hear about and when.')).toBeVisible()
  await page.getByRole('switch', { name: 'Reminders' }).click()
  await expect(page.getByRole('switch')).toHaveCount(5)
})

test('manage trips: empty state, restore and hold-to-delete', async ({ page }) => {
  await seed(page, { trips: [trip('a', 'Vienna', { booklet: { createdAt: 1 } }), trip('b', 'Rome', { booklet: { createdAt: 2 } }), trip('c', 'Active trip')] })
  await page.goto('/#/settings/trips')
  await expect(page.getByText('Vienna')).toBeVisible()
  await expect(page.getByText('Active trip')).toHaveCount(0)
  await page.getByRole('button', { name: 'Restore Vienna' }).click()
  await expect(page.getByText('Vienna restored')).toBeVisible()
  expect((await stored(page, TRIPS)).trips.find((t: { id: string }) => t.id === 'a').booklet).toBeUndefined()
  // a short press must not delete
  await hold(page, /Hold to delete Rome/, 300)
  await expect(page.getByText('Rome', { exact: true })).toBeVisible()
  await hold(page, /Hold to delete Rome/)
  await expect(page.getByText('No archived trips yet.')).toBeVisible()
})

test('wipe all trips: needs a hold, goes back to privacy, undo restores', async ({ page }) => {
  await seed(page, { trips: [trip('a', 'Paris'), trip('b', 'Rome')] })
  await page.goto('/#/settings/privacy/wipe')
  await hold(page, /Hold to wipe all trips/, 300)
  await expect(page).toHaveURL(/privacy\/wipe/)
  expect((await stored(page, TRIPS)).trips).toHaveLength(2)
  await hold(page, /Hold to wipe all trips|Keep holding/)
  await expect(page).toHaveURL(/#\/settings\/privacy$/)
  await expect(page.getByText('All trips wiped')).toBeVisible()
  expect((await stored(page, TRIPS)).trips).toHaveLength(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await stored(page, TRIPS)).trips.length).toBe(2)
})

test('delete account: hold deletes, resets settings and returns to splash', async ({ page }) => {
  await seed(page, { trips: [trip('a', 'Paris')], settings: { textSize: 'large' } })
  await page.goto('/#/settings/privacy/delete')
  await hold(page, /Hold to delete account/, 3000)
  await expect(page).toHaveURL(/#\/splash/)
  const s = await stored(page, SETTINGS)
  expect(s.onboarded).toBe(false)
  expect(s.textSize).toBe('default')
  expect((await stored(page, TRIPS)).trips).toHaveLength(0)
})

test('delete account offline keeps all data and says so', async ({ page }) => {
  await seed(page, { trips: [trip('a', 'Paris')] })
  await page.goto('/#/settings/privacy/delete?mock=offline')
  await hold(page, /Hold to delete account/, 3000)
  await expect(page.getByText('Couldn’t reach the server, so your account was not deleted.')).toBeVisible()
  expect((await stored(page, TRIPS)).trips).toHaveLength(1)
})

test('export on a touch device with file sharing opens the share sheet from the tap itself', async ({ page }) => {
  await seed(page, { trips: [trip('a', 'Paris')] })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'matchMedia', { value: (q: string) => ({ matches: q.includes('coarse'), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) })
    ;(navigator as unknown as Record<string, unknown>).canShare = () => true
    ;(navigator as unknown as Record<string, unknown>).share = (d: { files: File[] }) => { (window as unknown as Record<string, unknown>).__shared = d.files.map((f) => f.name); return Promise.resolve() }
  })
  await page.goto('/#/settings/privacy')
  await page.getByRole('button', { name: 'Export data' }).click()
  await expect(page.getByText('Backup shared')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __shared: string[] }).__shared[0])).toMatch(/^travelogue-backup-.*\.json$/)
})

test('export downloads a backup that imports back; invalid files change nothing', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }) })
  await seed(page, { trips: [trip('a', 'Paris', { activities: [{ id: 'x', title: 'Louvre', date: '2026-10-09', category: 'museum', done: false }] })] })
  await page.goto('/#/settings/privacy')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export data' }).click()])
  expect(download.suggestedFilename()).toMatch(/^travelogue-backup-\d{4}-\d{2}-\d{2}\.json$/)
  const path = await download.path()
  const fs = await import('node:fs')
  const json = fs.readFileSync(path!, 'utf8')

  // invalid input: error toast, data untouched, no safety copy written
  await page.getByTestId('import-input').setInputFiles({ name: 'photo.txt', mimeType: 'text/plain', buffer: Buffer.from('not a backup') })
  await expect(page.getByText(/isn’t a Travelogue backup/)).toBeVisible()
  await page.getByTestId('import-input').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"travelogue","format":1,"trips":[{"id":1}]}') })
  await expect(page.getByText(/isn’t a valid Travelogue backup/)).toBeVisible()
  expect((await stored(page, TRIPS)).trips).toHaveLength(1)
  expect(await stored(page, 'travelogue-v2-before-import')).toBeNull()

  // a wipe, then import the exported file under a different name and type
  await page.evaluate(() => { const k = 'travelogue-v2-trips'; localStorage.setItem(k, JSON.stringify({ version: 1, trips: [], selectedId: null })) })
  await page.reload()
  await page.getByTestId('import-input').setInputFiles({ name: 'renamed.bin', mimeType: 'application/octet-stream', buffer: Buffer.from(json) })
  await page.getByRole('dialog').getByRole('button', { name: 'Replace my trips' }).click()
  await expect(page.getByText('Imported 1 trip')).toBeVisible()
  const t = (await stored(page, TRIPS)).trips
  expect(t[0].activities[0].title).toBe('Louvre')
  expect(await stored(page, 'travelogue-v2-before-import')).not.toBeNull()
})

test('import cancel leaves data alone', async ({ page }) => {
  await seed(page, { trips: [trip('a', 'Paris')] })
  await page.goto('/#/settings/sync')
  const file = { app: 'travelogue', format: 1, trips: [], prefs: {} }
  await page.getByTestId('import-input').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  expect((await stored(page, TRIPS)).trips).toHaveLength(1)
})

test('sync now updates last synced; offline shows the offline card', async ({ page }) => {
  await seed(page, { settings: { account: { name: 'a', server: 's.example' } } })
  await page.goto('/#/settings/sync')
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sync now' }).click()
  await expect(page.getByText('Last synced just now')).toBeVisible()
  expect((await stored(page, SETTINGS)).sync.lastSyncedAt).toBeGreaterThan(0)

  await page.goto('/#/settings/sync?mock=offline')
  await page.reload()
  await page.getByRole('button', { name: 'Sync now' }).click()
  await expect(page.getByText('Not connected', { exact: true })).toBeVisible()
  await expect(page.getByText('Changes stay on this device until you reconnect.')).toBeVisible()
})

test('travel partner: invite link flow', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  await seed(page)
  await page.goto('/#/settings/partner')
  await expect(page).toHaveURL(/partner\/invite/)
  await page.getByRole('button', { name: 'Create invite link' }).click()
  await expect(page.getByText('Waiting for your partner')).toBeVisible()
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.locator('[role=status]').filter({ hasText: /Link copied|Couldn’t copy/ })).toBeVisible()
})

test('travel partner: joined partner can be unlinked by holding', async ({ page }) => {
  await seed(page)
  await page.addInitScript(() => { if (!localStorage.getItem('__p')) { localStorage.setItem('__p', '1'); localStorage.setItem('travelogue-v2-partner', JSON.stringify({ name: 'Marie', status: 'joined' })) } })
  await page.goto('/#/settings/partner')
  await expect(page.getByText('Marie')).toBeVisible()
  await hold(page, /Hold to unlink partner/, 2800)
  await expect(page).toHaveURL(/partner\/invite/)
  expect(await stored(page, 'travelogue-v2-partner')).toBeNull()
})

test('help and about are readable', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings/help')
  await page.getByRole('button', { name: 'Stamps' }).click()
  await expect(page.getByRole('button', { name: 'Stamps' })).toHaveAttribute('aria-expanded', 'true')
  await page.goto('/#/settings/about')
  await expect(page.getByText('0.1.0')).toBeVisible()
})
