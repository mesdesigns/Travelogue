import { expect, test, type Page } from '@playwright/test'

const trip = (extra: object = {}) => ({
  id: 't1', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-05', colorIndex: 3, createdAt: 1, ideas: [], todos: [],
  activities: [{ id: 'a1', title: 'Louvre highlights', date: '2027-01-04', category: 'culture', done: true, doneAt: 6, ...extra }],
})
async function seed(page: Page, t: unknown, now = '2027-01-04T12:00:00') {
  await page.clock.install({ time: new Date(now) })
  await page.addInitScript((tr) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if (!localStorage.getItem('travelogue-v2-trips')) localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: 't1' }))
  }, t)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
/** Pictures that still exist, as the device database holds them. */
const saved = (page: Page) => page.evaluate(() => new Promise<{ activityId: string; data: string }[]>((resolve, reject) => {
  const open = indexedDB.open('travelogue-v2-photos', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('photos', { keyPath: 'id' })
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const req = open.result.transaction('photos').objectStore('photos').getAll()
    req.onsuccess = () => { open.result.close(); resolve(req.result.filter((r) => !r.deleted)) }
  }
}))

async function pickPhoto(page: Page, testId: 'photo-take' | 'photo-choose') {
  await page.getByTestId(testId).evaluate(async (input: HTMLInputElement) => {
    const c = document.createElement('canvas'); c.width = 1600; c.height = 1200
    const ctx = c.getContext('2d')!
    const g = ctx.createLinearGradient(0, 0, 1600, 1200); g.addColorStop(0, '#be123c'); g.addColorStop(1, '#2a4d8f')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1600, 1200)
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/png'))
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'photo.png', { type: 'image/png' }))
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

test.describe('activity photo', () => {
  // The logic is the same on every screen size: one Chromium and one WebKit (iPhone) run cover the engines people use.
  test.beforeEach(({}, info) => { test.skip(!['chromium-desktop', 'iphone-se'].includes(info.project.name), 'covered on chromium-desktop and iphone-se') })

  test('a photo can be taken in the edit sheet, is shrunk, saved with the activity and removed again', async ({ page }) => {
    await seed(page, trip())
    await page.goto('/#/trip/t1/planner?day=2027-01-04')
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await expect(page.getByTestId('photo-take')).toHaveAttribute('capture', 'environment') // phones open the camera
    await pickPhoto(page, 'photo-take')
    await expect(page.getByTestId('photo-preview')).toBeVisible()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(async () => (await saved(page)).length).toBe(1)
    const photo = (await saved(page))[0].data
    expect(photo).toMatch(/^data:image\/jpeg/)
    expect(photo.length).toBeLessThan(300_000)
    expect((await stored(page)).activities[0].photo).toBeUndefined() // not in localStorage any more

    await page.reload() // it survives the app being closed
    await expect(page.getByTestId('activity-photos')).toContainText('1')
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await expect(page.getByTestId('photo-preview')).toBeVisible() // it comes back when the activity is edited
    await page.getByTestId('photo-remove').click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(async () => (await saved(page)).length).toBe(0)
  })

  test('several photos can be chosen at once, beside the single photo of an older version', async ({ page }) => {
    const old = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='
    await seed(page, trip({ photo: old }))
    await page.goto('/#/trip/t1/planner?day=2027-01-04')
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await expect(page.getByTestId('photo-choose')).toHaveAttribute('multiple', '')
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpzTQAAAABJRU5ErkJggg==', 'base64')
    await page.getByTestId('photo-choose').setInputFiles([{ name: 'a.png', mimeType: 'image/png', buffer: png }, { name: 'b.png', mimeType: 'image/png', buffer: png }])
    await expect(page.getByTestId('photo-preview')).toHaveCount(3)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(async () => (await saved(page)).length).toBe(2)
    expect((await stored(page)).activities[0].photo).toBe(old)
    await expect(page.getByTestId('activity-photos')).toContainText('3')
  })

  test('photos follow an activity to the ideas and back to the plan', async ({ page }) => {
    await seed(page, trip({ done: false, doneAt: undefined }))
    await page.goto('/#/trip/t1/planner?day=2027-01-04')
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await pickPhoto(page, 'photo-choose')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(async () => (await saved(page)).length).toBe(1)
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await page.getByTestId('activity-to-idea').click()
    await expect.poll(async () => (await stored(page)).ideas.length).toBe(1)
    expect((await stored(page)).ideas[0].id).toBe((await saved(page))[0].activityId)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByTestId('activity-photos')).toContainText('1')
  })

  test('saving while the photo is still being shrunk waits for it instead of saving without it', async ({ page }) => {
    await seed(page, trip())
    await page.addInitScript(() => {
      const real = window.createImageBitmap.bind(window) as (...a: any[]) => Promise<ImageBitmap>
      ;(window as any).createImageBitmap = (...a: any[]) => new Promise((r) => setTimeout(r, 1500)).then(() => real(...a))
    })
    await page.goto('/#/trip/t1/planner?day=2027-01-04')
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await pickPhoto(page, 'photo-choose')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(async () => (await saved(page))[0]?.data ?? '').toMatch(/^data:image\/jpeg/)
  })

  test('a file that is not an image is refused with a message', async ({ page }) => {
    await seed(page, trip())
    await page.goto('/#/trip/t1/planner?day=2027-01-04')
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await page.getByTestId('photo-choose').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
    await expect(page.getByRole('alert')).toContainText('not a photo')
    expect((await stored(page)).activities[0].photo).toBeUndefined()
  })

  test('the photo shows in the booklet after the trip is concluded', async ({ page }) => {
    await seed(page, trip(), '2027-01-10T12:00:00')
    await page.goto('/#/trip/t1/planner?day=2027-01-04')
    await page.getByRole('button', { name: /Louvre highlights/ }).click()
    await pickPhoto(page, 'photo-choose')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.goto('/#/trip/t1/booklet/new')
    await page.reload() // a fresh page, as in the booklets tests
    const btn = page.getByRole('button', { name: 'Hold to conclude trip' })
    await btn.scrollIntoViewIfNeeded()
    const box = (await btn.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down(); await page.waitForTimeout(2200); await page.mouse.up()
    await expect(page).toHaveURL(/booklet$/)
    await expect(page.getByTestId('booklet-photo')).toBeVisible()
    await expect(page.getByTestId('booklet-photo')).toHaveAttribute('alt', 'Photo of Louvre highlights')
  })
})
