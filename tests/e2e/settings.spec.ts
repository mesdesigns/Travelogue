import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { APP_VERSION } from '../../src/utils/appInfo'
import { useDrawerLayout } from '../helpers/viewport'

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
  await b.scrollIntoViewIfNeeded() // small phones: the button can sit below the fold
  await page.waitForTimeout(900) // a focused field smooth-scrolls itself to the center ~300ms after focus (keyboard handling)
  const vh = await page.evaluate(() => innerHeight)
  let box = (await b.boundingBox())!
  for (let i = 0; i < 40; i++) { // wait until the button is on screen and has stopped moving
    await page.waitForTimeout(100)
    const next = (await b.boundingBox())!
    const still = Math.abs(next.y - box.y) < 0.5
    box = next
    if (still && box.y + box.height <= vh) break
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(ms)
  await page.mouse.up()
}

test('menu links every settings screen', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings')
  for (const [name, heading] of [['Accessibility & layout', 'Accessibility & layout'], ['Language', 'Language'], ['Privacy & Data', 'Privacy & Data'], ['Help', 'Help'], ['About', 'About'], ['Trips & colors', 'Trips & colors']]) {
    await page.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'You' })).toBeVisible()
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

test('language: stored; only English is selectable; no region, currency, time or unit settings', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings')
  for (const text of ['Region & units', 'Currency', 'Time & dates', 'Language & time']) await expect(page.getByText(text)).toHaveCount(0)
  await page.getByRole('link', { name: 'Language' }).click()
  await expect(page.getByText('24-hour time')).toHaveCount(0)
  await expect(page.getByText('Week starts on')).toHaveCount(0)
  for (const name of ['Deutsch', 'Français', '日本語']) await expect(page.getByRole('radio', { name })).toBeDisabled()
  await expect(page.getByText('Coming soon', { exact: true })).toHaveCount(3)
  await page.getByText('English', { exact: true }).click()
  expect((await stored(page, SETTINGS)).language).toBe('en')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'You' })).toBeVisible()
})

test('without an account: no sync/partner entries and a not-backed-up note', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings')
  await expect(page.getByTestId('not-backed-up')).toContainText('Nothing here is backed up')
  for (const name of [/Travel partner/, /Sync/, /Currency/, /Region/]) await expect(page.getByRole('link', { name })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Reminders/ })).toBeVisible()
  await expect(page.getByText('Coming soon', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Not connected')).toHaveCount(0)
  await page.goto('/#/settings/privacy')
  await expect(page.getByRole('button', { name: /Delete account/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Delete account/ })).toHaveCount(0)
  await page.goto('/#/settings/sync')
  await expect(page.getByRole('heading', { level: 1, name: 'Travelogue' })).toBeVisible() // removed route falls back to Home
})

test('manage trips: empty state, restore and hold-to-delete', async ({ page }) => {
  await useDrawerLayout(page) // checks the phone wheel
  await seed(page, { trips: [trip('a', 'Vienna', { booklet: { createdAt: 1 } }), trip('b', 'Rome', { booklet: { createdAt: 2 } }), trip('c', 'Active trip')] })
  // the colors-in-use list further down repeats trip names (live ones too), so look only at the concluded trips' list
  const concluded = page.locator('ul').filter({ has: page.getByRole('button', { name: /^Restore / }) })
  await page.goto('/#/settings/trips')
  await expect(concluded.getByText('Vienna', { exact: true })).toBeVisible()
  await expect(concluded.getByText('Active trip')).toHaveCount(0)
  // View booklet is a separate, read-only door: it opens the booklet and nothing changes
  await page.getByRole('button', { name: /View the Vienna booklet/ }).click()
  await expect(page).toHaveURL(/#\/trip\/a\/booklet$/)
  await expect(page.getByRole('heading', { level: 1, name: /Vienna/ })).toBeVisible()
  await page.goBack().catch(() => {})
  await page.goto('/#/settings/trips')
  expect((await stored(page, TRIPS)).trips.find((t: { id: string }) => t.id === 'a').booklet).toBeDefined()
  await page.getByRole('button', { name: 'Restore Vienna as a live trip' }).click()
  await expect(page.getByText('Vienna restored')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).last().click() // undo puts the booklet back
  expect((await stored(page, TRIPS)).trips.find((t: { id: string }) => t.id === 'a').booklet).toBeDefined()
  await page.getByRole('button', { name: 'Restore Vienna as a live trip' }).click()
  expect((await stored(page, TRIPS)).trips.find((t: { id: string }) => t.id === 'a').booklet).toBeUndefined()
  await page.goto('/#/')
  await expect(page.getByRole('option', { name: /Vienna/ })).toBeVisible() // live again on the wheel
  await page.goto('/#/settings/trips')
  // the buttons are comfortable to hit
  for (const n of [/View the Rome booklet/, /Restore Rome/]) expect((await page.getByRole('button', { name: n }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  // a short press must not delete
  await hold(page, /Hold to delete Rome/, 300)
  await expect(concluded.getByText('Rome', { exact: true })).toBeVisible()
  await hold(page, /Hold to delete Rome/)
  await page.getByRole('button', { name: 'Cancel' }).click() // the extra confirmation: canceling keeps the trip
  await expect(concluded.getByText('Rome', { exact: true })).toBeVisible()
  await hold(page, /Hold to delete Rome/)
  await page.getByTestId('confirm-dialog-ok').click()
  await expect(page.getByText('No concluded trips yet.')).toBeVisible()
})

test('wipe all trips: needs a hold, goes back to privacy, undo restores', async ({ page }) => {
  await seed(page, { trips: [trip('a', 'Paris'), trip('b', 'Rome')] })
  await page.goto('/#/settings/privacy/wipe')
  await page.getByLabel(/To confirm, type/).fill('wipe')
  await hold(page, /Hold to wipe all trips/, 300)
  await expect(page).toHaveURL(/privacy\/wipe/)
  expect((await stored(page, TRIPS)).trips).toHaveLength(2)
  await hold(page, /Hold to wipe all trips|Keep holding/)
  expect((await stored(page, TRIPS)).trips).toHaveLength(2) // still there until the dialog is accepted
  await page.getByTestId('confirm-dialog-ok').click()
  await expect(page).toHaveURL(/#\/settings\/privacy$/)
  await expect(page.getByText('All trips wiped')).toBeVisible()
  expect((await stored(page, TRIPS)).trips).toHaveLength(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await stored(page, TRIPS)).trips.length).toBe(2)
})

test('wipe stays locked until the word is typed', async ({ page }) => {
  await seed(page, { trips: [trip('a', 'Paris')] })
  for (const [url, name, word] of [['wipe', /Hold to wipe all trips/, 'wipe']] as const) {
    await page.goto(`/#/settings/privacy/${url}`)
    const btn = page.getByRole('button', { name })
    await expect(btn).toBeDisabled()
    const field = page.getByLabel(/To confirm, type/)
    await field.fill('nope')
    await expect(btn).toBeDisabled()
    await field.fill(` ${word.toUpperCase()} `) // case and spaces don't matter
    await expect(btn).toBeEnabled()
    await field.fill('')
    await expect(btn).toBeDisabled()
  }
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
  await page.goto('/#/settings/privacy')
  const file = { app: 'travelogue', format: 1, trips: [], prefs: {} }
  await page.getByTestId('import-input').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  expect((await stored(page, TRIPS)).trips).toHaveLength(1)
})

test('help and about are readable', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings/help')
  await page.getByRole('button', { name: 'Stamps' }).click()
  await expect(page.getByRole('button', { name: 'Stamps' })).toHaveAttribute('aria-expanded', 'true')
  await page.goto('/#/settings/about')
  await expect(page.getByText(APP_VERSION)).toBeVisible()
})

test('what’s new lists releases from the settings menu', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings')
  await page.getByRole('link', { name: 'What’s new' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'What’s new' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: /Version 0\.1\.0/ })).toBeVisible()
})

test('what’s new: the “Current” pill is readable (contrast >= 4.5:1)', async ({ page }) => {
  await seed(page)
  await page.goto('/#/settings/whats-new')
  const pill = page.getByText('Current', { exact: true })
  await expect(pill).toBeVisible()
  const ratio = await pill.evaluate((el) => {
    const lum = (c: string) => {
      const [r, g, b] = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const s = getComputedStyle(el)
    const [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x)
    return (a + 0.05) / (b + 0.05)
  })
  expect(ratio).toBeGreaterThanOrEqual(4.5)
})

test('stored files: listed with sizes, opens read-only text, photos hidden', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    const t = { id: 't1', destination: 'Paris', code: 'PAR', start: '2030-01-03', end: '2030-01-05', colorIndex: 1, createdAt: 1, activities: [], ideas: [], todos: [], booklet: { createdAt: 2, cover: 'data:image/jpeg;base64,' + 'A'.repeat(4000) } }
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  })
  await page.goto('/#/settings/privacy')
  await page.getByRole('link', { name: 'View stored files' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Stored files' })).toBeVisible()
  const trips = page.getByRole('button', { name: /Trips and booklets/ })
  await expect(trips).toContainText('1 trip')
  await expect(trips).toContainText('travelogue-v2-trips')
  await trips.click()
  const text = page.getByTestId('file-contents')
  await expect(text).toContainText('"destination": "Paris"')
  await expect(text).toContainText('[photo, 4 KB]')
  await expect(text).not.toContainText('AAAA')
  await page.getByRole('button', { name: /Settings/ }).click()
  await expect(page.getByTestId('file-contents')).toContainText('onboarded')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy & Data' })).toBeVisible()
})

test('the You page shows real travel stats from the trips on this device', async ({ page }) => {
  await seed(page, {
    trips: [trip('t1', 'Paris', {
      start: '2026-10-08', end: '2026-10-12',
      activities: [
        { id: 'a1', title: 'Coffee', date: '2026-10-08', category: 'food', done: true },
        { id: 'a2', title: 'Crêpes', date: '2026-10-09', category: 'food', done: true },
        { id: 'a3', title: 'Louvre', date: '2026-10-09', category: 'culture', done: true, photo: 'data:image/jpeg;base64,/9j/4AAQ' },
        { id: 'a4', title: 'Skipped', date: '2026-10-10', category: 'nature', done: false },
      ],
    })],
  })
  await page.goto('/#/you')
  await expect(page.getByRole('heading', { level: 1, name: 'You' })).toBeVisible()
  await page.getByTestId('passport-dot-stats').click()
  const stats = page.getByTestId('travel-stats')
  await expect(stats.getByRole('heading', { name: 'Your travels' })).toBeVisible()
  await expect(stats.locator('[data-stat="trips"] dd')).toHaveText('1')
  await expect(stats.locator('[data-stat="days"] dd')).toHaveText('5')
  await expect(stats.locator('[data-stat="stamped"] dd')).toHaveText('3')
  await expect(stats.locator('[data-stat="photos"] dd')).toHaveText('1')
  await expect(stats.getByText('Food & drink')).toBeVisible()
  await page.goto('/#/settings') // the old address still works
  await expect(page.getByRole('heading', { level: 1, name: 'You' })).toBeVisible()
})

test('the passport card swipes between map, what you do and your travels', async ({ page }) => {
  await seed(page, {
    trips: [
      trip('t1', 'Paris', {
        booklet: { createdAt: 2 },
        activities: [
          { id: 'a1', title: 'Coffee', date: '2026-10-08', category: 'food', done: true },
          { id: 'a2', title: 'Crêpes', date: '2026-10-09', category: 'food', done: true },
          { id: 'a3', title: 'Louvre', date: '2026-10-09', category: 'culture', done: true },
          { id: 'a4', title: 'Park', date: '2026-10-10', category: 'nature', done: true },
        ],
      }),
      trip('t2', 'Rome', { booklet: { createdAt: 2 }, colorIndex: 1 }),
      trip('t3', 'Tokyo', { start: '2099-01-01', end: '2099-01-05' }),
    ],
  })
  await page.goto('/#/you')
  const card = page.getByTestId('passport-card')
  await expect(card.getByTestId('travel-map')).toBeVisible()
  await card.getByTestId('passport-dot-mix').click()
  await expect(card.getByRole('heading', { name: 'What you do' })).toBeInViewport()
  await expect(card.locator('[data-share="food"]')).toContainText('50%')
  await expect(card.getByTestId('category-mix')).toContainText('Foodie')
  await card.getByTestId('passport-dot-map').click()
  await expect(card.getByTestId('travel-map')).toBeInViewport()
})

test('the passport card advances by itself until you touch it', async ({ page }) => {
  await seed(page)
  await page.goto('/#/you')
  const card = page.getByTestId('passport-card')
  await expect(card.getByTestId('passport-dot-map')).toHaveAttribute('aria-current', 'true')
  await expect(card.getByTestId('passport-dot-mix')).toHaveAttribute('aria-current', 'true', { timeout: 9000 })
  await card.getByTestId('passport-dot-map').click()
  await page.waitForTimeout(6500)
  await expect(card.getByTestId('passport-dot-map')).toHaveAttribute('aria-current', 'true') // you took over: it stays put
})

test('the passport card does not move on its own with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page)
  await page.goto('/#/you')
  await page.waitForTimeout(6500)
  await expect(page.getByTestId('passport-dot-map')).toHaveAttribute('aria-current', 'true')
})

test('the passport card shows honest empty states, no demo content', async ({ page }) => {
  await seed(page)
  await page.goto('/#/you')
  const card = page.getByTestId('passport-card')
  await card.getByTestId('passport-dot-mix').click()
  await expect(card.getByText('Stamp activities on a trip and what you like to do shows up here.')).toBeInViewport()
})

test('Reminders: master switch hides the options, switches and times are saved', async ({ page }) => {
  await seed(page)
  await page.goto('/#/you')
  await page.getByRole('link', { name: 'Reminders' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Reminders' })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Daily stamp reminder' })).toBeVisible()
  await page.getByRole('switch', { name: 'End of day wrap-up' }).click()
  await page.getByTestId('time-stampTime').fill('07:45')
  await expect(page.getByText('07:45')).toBeVisible()
  await page.getByRole('switch', { name: 'Reminders', exact: true }).click() // master off
  await expect(page.getByRole('switch', { name: 'Daily stamp reminder' })).toHaveCount(0)
  await expect(page.getByText('Turn on reminders to choose what you hear about and when.')).toBeVisible()
  const r = (await stored(page, SETTINGS)).reminders
  expect(r).toMatchObject({ enabled: false, endOfDay: true, stampTime: '07:45' })
})

test.describe('guest registers from inside the app', () => {
  test('You page and menu offer it; registering keeps the trips and stores no password', async ({ page }) => {
    await seed(page, { trips: [trip('a', 'Vienna')] })
    await page.goto('/#/settings')
    await expect(page.getByTestId('create-account')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Create account' })).toBeVisible()
    await page.getByTestId('create-account').click()
    await expect(page).toHaveURL(/#\/settings\/account$/)
    await expect(page.getByText('Your trip stays as it is and is backed up')).toBeVisible()

    // empty form: errors, nothing registered
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Enter the server address.')).toBeVisible()
    expect((await stored(page, SETTINGS)).account ?? null).toBeNull()

    await page.getByPlaceholder('Server address').fill('travel.example.com')
    await page.getByPlaceholder('Username').fill('anna')
    await page.getByPlaceholder('Password').fill('correct horse')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page).toHaveURL(/#\/(you|settings)$/)
    const s = await stored(page, SETTINGS)
    expect(s.account).toEqual({ name: 'anna', server: 'https://travel.example.com' })
    expect(JSON.stringify(s)).not.toContain('correct horse')
    expect((await stored(page, TRIPS)).trips).toHaveLength(1)
    await expect(page.getByTestId('not-backed-up')).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Sync/ })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Create account' })).toHaveCount(0)
  })

  test('a registered person is sent back from the page', async ({ page }) => {
    await seed(page, { settings: { account: { name: 'anna', server: 'https://x.example.com' } } })
    await page.goto('/#/settings/account')
    await expect(page).toHaveURL(/#\/(you|settings)$/)
  })

  test('a rejected attempt creates nothing and keeps the password out of the field', async ({ page }) => {
    await seed(page)
    await page.goto('/#/onboarding?mock=wrong-credentials') // switches the mock backend; then move on without reloading
    await expect(page.getByPlaceholder('Server address')).toBeVisible() // the mock is switched when this screen mounts
    await page.evaluate(() => { location.hash = '#/settings/account' })
    await expect(page.getByRole('heading', { level: 1, name: 'Create account' })).toBeVisible()
    await page.getByPlaceholder('Server address').fill('travel.example.com')
    await page.getByPlaceholder('Username').fill('anna')
    await page.getByPlaceholder('Password').fill('x')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Username or password is wrong.')).toBeVisible()
    await expect(page.getByPlaceholder('Password')).toHaveValue('')
    expect((await stored(page, SETTINGS)).account ?? null).toBeNull()
  })
})
