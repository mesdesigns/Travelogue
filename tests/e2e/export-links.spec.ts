import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])

async function seed(page: Page, trip: Record<string, unknown>) {
  await page.addInitScript((t) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, trip)
}
const base = (o: Record<string, unknown> = {}) => ({
  id: 't1', destination: 'Paris', code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 3, createdAt: 1, ideas: [], todos: [], activities: [], ...o,
})

test.describe('activity links', () => {
  test('a link is checked before it is saved', async ({ page }) => {
    await seed(page, base())
    await page.goto('/#/trip/t1')
    await page.getByRole('navigation', { name: 'Trip navigation' }).getByRole('button', { name: 'Add activity' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add activity' })
    await dialog.getByLabel('What are you doing?').fill('Louvre')
    await dialog.getByLabel('Link (optional)').fill('louvre museum')
    await dialog.getByRole('button', { name: 'Add to plan' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Enter a web address')
    expect((await stored(page)).activities).toHaveLength(0) // nothing saved with a bad link
    await dialog.getByLabel('Link (optional)').fill('javascript:alert(1)')
    await dialog.getByRole('button', { name: 'Add to plan' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Enter a web address')
    await dialog.getByLabel('Link (optional)').fill('maps.google.com/?q=louvre')
    await dialog.getByRole('button', { name: 'Add to plan' }).click()
    expect((await stored(page)).activities[0]).toMatchObject({ title: 'Louvre', link: 'https://maps.google.com/?q=louvre' })
  })

  test('the link shows on the activity ticket as a new-tab link', async ({ page }) => {
    await seed(page, base({ activities: [{ id: 'a', title: 'Louvre', date: plus(0), category: 'culture', done: false, link: 'https://maps.app.goo.gl/x' }] }))
    await page.goto('/#/trip/t1/stamps')
    const a = page.getByTestId('activity-link')
    await expect(a).toHaveAttribute('href', 'https://maps.app.goo.gl/x')
    await expect(a).toHaveAttribute('target', '_blank')
    await expect(a).toHaveAttribute('rel', /noopener/)
    expect((await a.boundingBox())!.width).toBeGreaterThanOrEqual(44)
  })

  test('a stored link that is not a web address is never rendered as a link', async ({ page }) => {
    await seed(page, base({ activities: [{ id: 'a', title: 'Louvre', date: plus(0), category: 'culture', done: false, link: 'javascript:alert(1)' }] }))
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByText('Louvre')).toBeVisible()
    await expect(page.getByTestId('activity-link')).toHaveCount(0)
  })
})

test.describe('booklet export', () => {
  const booklet = () => base({
    start: '2027-01-03', end: '2027-01-05', booklet: { createdAt: 5, skipped: 1 },
    activities: [
      { id: 'a1', title: 'Coffee in Le Marais', date: '2027-01-03', category: 'food', done: true, doneAt: 5 },
      { id: 'a2', title: 'Louvre highlights', date: '2027-01-04', category: 'culture', done: true, doneAt: 6, link: 'https://maps.app.goo.gl/x' },
    ],
  })

  test('save as images downloads PNG pages', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }) })
    await seed(page, booklet())
    await page.goto('/#/trip/t1/booklet')
    const btn = page.getByTestId('export-images')
    await expect(btn).toBeEnabled({ timeout: 15000 })
    await expect(btn).toContainText('Save as images')
    expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    const [dl] = await Promise.all([page.waitForEvent('download'), btn.click()])
    expect(dl.suggestedFilename()).toBe('Paris-2027.png')
    const buf = readFileSync((await dl.path())!)
    expect([...buf.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]) // PNG signature
    expect(buf.readUInt32BE(16)).toBe(1080) // width
    expect(buf.readUInt32BE(20)).toBe(1620) // height
    await expect(page.getByText('Images saved')).toBeVisible()
  })

  test('a long booklet becomes several numbered images', async ({ page }) => {
    const acts = Array.from({ length: 30 }, (_, i) => ({ id: `x${i}`, title: `Stop ${i + 1}`, date: i < 15 ? '2027-01-03' : '2027-01-04', category: 'other', done: true, doneAt: 1 }))
    await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }) })
    await seed(page, { ...booklet(), activities: acts })
    await page.goto('/#/trip/t1/booklet')
    await expect(page.getByTestId('export-images')).toBeEnabled({ timeout: 15000 })
    const names: string[] = []
    page.on('download', (d) => names.push(d.suggestedFilename()))
    await page.getByTestId('export-images').click()
    await expect.poll(() => names.length).toBeGreaterThan(2)
    expect(names[0]).toBe('Paris-2027-1.png')
  })

  test('on a phone the images go to the share sheet in one go', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the share sheet is for touch devices')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
      Object.defineProperty(navigator, 'share', { value: async (d: { files: File[] }) => { (window as unknown as { __shared: string[] }).__shared = d.files.map((f) => `${f.name}:${f.type}`) }, configurable: true })
    })
    await seed(page, booklet())
    await page.goto('/#/trip/t1/booklet')
    await expect(page.getByTestId('export-images')).toBeEnabled({ timeout: 15000 })
    await page.getByTestId('export-images').click()
    await expect(page.getByText('Images shared')).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { __shared: string[] }).__shared)).toEqual(['Paris-2027.png:image/png'])
  })

  test('save as PDF opens the print dialog, and print hides the controls', async ({ page }) => {
    await seed(page, booklet())
    await page.addInitScript(() => { (window as unknown as { __printed: number }).__printed = 0; window.print = () => { (window as unknown as { __printed: number }).__printed++ } })
    await page.goto('/#/trip/t1/booklet')
    await page.getByTestId('export-pdf').click()
    expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1)
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByTestId('export-pdf')).toBeHidden()
    await expect(page.getByTestId('export-images')).toBeHidden()
    await expect(page.getByRole('heading', { level: 1, name: /Paris/ })).toBeVisible()
    await expect(page.getByText('Louvre highlights')).toBeVisible()
  })
})

test('a very long activity title is cut off inside its ticket instead of widening the page', async ({ page }) => {
  const long = 'A very long activity name that should be cut off with an ellipsis somewhere near the end of the line'
  await seed(page, base({ booklet: { createdAt: 5 }, start: plus(-3), end: plus(-1), activities: [{ id: 'a', title: long, date: plus(-2), category: 'food', done: true, doneAt: 1 }] }))
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/#/trip/t1/booklet')
  await expect(page.getByText(long)).toBeAttached()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})
