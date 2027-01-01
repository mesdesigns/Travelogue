import { expect, test, type Page } from '@playwright/test'

// Home pins the trip you are on: its ticket, and under a tear line what is next today with directions.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const at = async (page: Page, h: number, m: number) => {
  const t = new Date(); t.setHours(h, m, 0, 0)
  await page.clock.setFixedTime(t)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}

async function open(page: Page, { running = true, activities = true } = {}) {
  const now = new Date(); now.setHours(12, 0, 0, 0)
  await page.clock.install({ time: now }) // time must keep moving: a frozen Date.now() makes Vue drop clicks behind a second listener
  await page.setViewportSize({ width: 375, height: 667 })
  const act = (id: string, title: string, time: string) => ({ id, title, date: plus(0), time, category: 'food', done: false })
  const trip = (id: string, destination: string, code: string, a: number, b: number, extra = {}) => ({ id, destination, code, start: plus(a), end: plus(b), colorIndex: 0, createdAt: 1, activities: [], ideas: [], todos: [], ...extra })
  const trips = [
    ...(running ? [trip('t1', 'Paris', 'PAR', -1, 3, { accommodationLink: 'https://example.com/hotel', activities: activities ? [act('a2', 'Museum', '14:00'), act('a3', 'Dinner', '19:00')] : [] })] : []),
    trip('t2', 'Berlin', 'BER', 20, 24),
  ]
  await page.addInitScript((tr) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: 'mobile' }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: tr, selectedId: null }))
  }, trips)
  await page.goto('/#/')
  await page.getByRole('listbox').waitFor()
}
const pinned = (page: Page) => page.getByTestId('happening-now')

test('the running trip is pinned with what is next, and leaves the wheel to the others', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('heading', { name: 'Happening now' })).toBeVisible()
  await expect(pinned(page)).toContainText('Day 2 of 5')
  const next = page.getByTestId('next-up')
  await expect(next).toContainText('Museum')
  await expect(next).toContainText('in 2 h')
  await expect(next.getByRole('link', { name: 'Directions to Museum' })).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=Museum%2C%20Paris')
  await expect(pinned(page).getByTestId('accommodation-link')).toBeVisible()
  await expect(page.getByRole('option')).toHaveCount(1)
  await expect(page.getByRole('option')).toContainText('BER')
  await expect(page.getByRole('heading', { name: 'Your other trips' })).toBeVisible()
})

test('tapping the pinned ticket opens the trip, which keeps its ordinary ticket', async ({ page }) => {
  await open(page)
  await pinned(page).getByRole('button', { name: 'Open Paris' }).click()
  await expect(page).toHaveURL(/#\/trip\/t1/)
  await expect(page.getByTestId('trip-strip').locator('.ticket')).toContainText('Day 2 of 5')
  await expect(page.getByTestId('next-up')).toHaveCount(0)
})

test('running late: the ticket keeps the activity for 15 minutes', async ({ page }) => {
  await open(page)
  await at(page, 14, 15)
  await expect(page.getByTestId('next-up')).toContainText('Museum')
  await expect(page.getByTestId('next-up')).toContainText('now')
  await at(page, 14, 16)
  await expect(page.getByTestId('next-up')).toContainText('Dinner')
})

test('nothing left today: still pinned, with the accommodation, without the next line', async ({ page }) => {
  await open(page, { activities: false })
  await expect(pinned(page)).toContainText('Day 2 of 5')
  await expect(pinned(page).getByTestId('accommodation-link')).toBeVisible()
  await expect(page.getByTestId('next-up')).toHaveCount(0)
})

test('press and hold the pinned ticket for quick info', async ({ page }) => {
  await open(page)
  const b = (await pinned(page).getByRole('button', { name: 'Open Paris' }).boundingBox())!
  await page.mouse.move(b.x + 40, b.y + 20)
  await page.mouse.down()
  await expect(page.getByTestId('trip-quick-info')).toBeVisible()
  await page.mouse.up()
  await expect(page).not.toHaveURL(/trip\//)
})

test('no trip running: no pinned section', async ({ page }) => {
  await open(page, { running: false })
  await expect(page.getByRole('heading', { name: 'Your trips' })).toBeVisible()
  await expect(pinned(page)).toHaveCount(0)
})

for (const running of [true, false]) {
  test(`opening the app ${running ? 'during a trip starts on Home' : 'with no trip running returns to where you left off'}`, async ({ page }) => {
    await open(page, { running })
    await page.addInitScript(() => localStorage.setItem('travelogue-v2-last-place', JSON.stringify({ id: 't2', tab: 'days' })))
    await page.goto('about:blank')
    await page.goto('/')
    if (running) {
      await expect(pinned(page)).toBeVisible()
      await expect(page).not.toHaveURL(/trip\//)
    } else await expect(page).toHaveURL(/#\/trip\/t2/)
  })
}
