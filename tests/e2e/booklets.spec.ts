import { expect, test, type Page } from '@playwright/test'

const TRIP = {
  id: 't1', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-05', colorIndex: 3, createdAt: 1,
  ideas: [], todos: [],
  activities: [
    { id: 'a1', title: 'Coffee in Le Marais', date: '2027-01-03', category: 'food', done: true, doneAt: 5 },
    { id: 'a2', title: 'Louvre highlights', date: '2027-01-04', category: 'museum', done: true, doneAt: 6 },
    { id: 'a3', title: 'Skipped picnic', date: '2027-01-04', category: 'nature', done: false },
  ],
}

async function seed(page: Page, trip: unknown = TRIP) {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if (!localStorage.getItem('travelogue-v2-trips'))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, trip)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])

async function hold(page: Page, ms: number) {
  const btn = page.getByRole('button', { name: 'Hold to create booklet' })
  await btn.scrollIntoViewIfNeeded()
  const box = (await btn.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(ms)
  await page.mouse.up()
}

/** Feeds a generated image of the given size to the cover file input. */
async function pickImage(page: Page, w: number, h: number) {
  await page.locator('input[type=file]').waitFor({ state: 'attached' })
  await page.evaluate(async ([w, h]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const ctx = c.getContext('2d')!
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#be123c'); g.addColorStop(1, '#2a4d8f')
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/png'))
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'cover.png', { type: 'image/png' }))
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, [w, h])
}

test.describe('create booklet', () => {
  test('shows the summary and keeps the trip open on a quick tap', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/booklet/new')
    await expect(page.getByRole('heading', { name: 'Create booklet' })).toBeVisible()
    await expect(page.getByText('Paris 2027')).toBeVisible()
    await expect(page.getByText('2 of 3 ideas stamped')).toBeVisible()
    await expect(page.getByText('1 skipped idea goes back to your idea pool')).toBeVisible()
    await page.getByRole('button', { name: 'Hold to create booklet' }).click()
    await page.waitForTimeout(300)
    expect((await stored(page)).booklet).toBeUndefined()
    await expect(page).toHaveURL(/booklet\/new/)
  })

  test('press and hold concludes the trip, returns skipped activities to ideas and opens the booklet', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/booklet/new')
    await hold(page, 1500)
    await expect(page).toHaveURL(/#\/trip\/t1\/booklet$/)
    const trip = await stored(page)
    expect(trip.booklet.createdAt).toBeGreaterThan(0)
    expect(trip.ideas.map((i: { title: string }) => i.title)).toEqual(['Skipped picnic'])
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Paris 2027' })).toBeVisible()
  })

  test('releasing early cancels', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/booklet/new')
    await hold(page, 500)
    await page.waitForTimeout(900)
    expect((await stored(page)).booklet).toBeUndefined()
  })

  test('large photos are resized to at most 1200px JPEG before saving', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/booklet/new')
    await pickImage(page, 3000, 2000)
    const img = page.getByAltText('Booklet cover photo preview')
    await expect(img).toBeVisible()
    await hold(page, 1500)
    await expect(page).toHaveURL(/booklet$/)
    const cover: string = (await stored(page)).booklet.cover
    expect(cover.startsWith('data:image/jpeg')).toBe(true)
    const dims = await page.evaluate((src) => new Promise<number[]>((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.src = src }), cover)
    expect(dims).toEqual([1200, 800])
    await expect(page.getByRole('img', { name: 'Cover of Paris 2027' })).toBeVisible()
  })

  test('a non-image file shows a clear error and nothing is changed', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/booklet/new')
    await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
    await expect(page.getByRole('alert')).toContainText('not a photo')
    expect((await stored(page)).booklet).toBeUndefined()
  })

  test('a corrupt image shows an error', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/booklet/new')
    await page.locator('input[type=file]').setInputFiles({ name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not really a jpeg') })
    await expect(page.getByRole('alert')).toContainText('could not be read')
  })

  test('full storage is reported and the trip stays open', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/booklet/new')
    await pickImage(page, 800, 600)
    await expect(page.getByAltText('Booklet cover photo preview')).toBeVisible()
    await page.evaluate(() => {
      const orig = Storage.prototype.setItem
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k.includes('probe') || v.includes('"booklet"')) throw new DOMException('full', 'QuotaExceededError')
        return orig.call(this, k, v)
      }
    })
    await hold(page, 1500)
    await expect(page.getByRole('alert')).toContainText('storage')
    expect((await stored(page)).booklet).toBeUndefined()
    await expect(page).toHaveURL(/booklet\/new/)
  })

  test('a concluded trip redirects to its booklet; unknown trips go home', async ({ page }) => {
    await seed(page, { ...TRIP, booklet: { createdAt: 9 } })
    await page.goto('/#/trip/t1/booklet/new')
    await expect(page).toHaveURL(/#\/trip\/t1\/booklet$/)
    await page.goto('/#/trip/zzz/booklet/new')
    await expect(page).toHaveURL(/#\/$/)
  })
})

test.describe('view booklet', () => {
  test.beforeEach(async ({ page }) => seed(page, { ...TRIP, booklet: { createdAt: 9 } }))

  test('shows stats and only stamped activities, grouped by day', async ({ page }) => {
    await page.goto('/#/trip/t1/booklet')
    await expect(page.getByRole('heading', { name: 'Paris 2027' })).toBeVisible()
    const stats = page.getByLabel('Trip summary')
    await expect(stats).toContainText('2')
    await expect(stats).toContainText('Stamped')
    await expect(stats).toContainText('Skipped')
    await expect(stats).toContainText('Days')
    await expect(page.getByText('Coffee in Le Marais')).toBeVisible()
    await expect(page.getByText('Louvre highlights')).toBeVisible()
    await expect(page.getByText('Skipped picnic')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Monday, 4 January' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Coffee/ })).toHaveCount(0) // read-only
  })

  test('back returns home', async ({ page }) => {
    await page.goto('/#/trip/t1/booklet')
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page).toHaveURL(/#\/$/)
  })

  test('an open trip has no booklet and redirects to today', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [{ id: 't1', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-05', colorIndex: 0, activities: [], ideas: [], todos: [], createdAt: 1 }], selectedId: 't1' })))
    await page.goto('/#/trip/t1/booklet')
    await expect(page).toHaveURL(/#\/trip\/t1$/)
  })
})
