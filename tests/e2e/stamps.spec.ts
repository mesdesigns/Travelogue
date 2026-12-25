import { expect, test, type Page } from '@playwright/test'
import { dockShortcut } from '../helpers/dock'

const TRIP = {
  id: 't1', destination: 'Paris', code: 'PAR', start: '2027-01-03', end: '2027-01-05', colorIndex: 0, createdAt: 1,
  ideas: [], todos: [],
  activities: [
    { id: 'a1', title: 'Coffee in Le Marais', date: '2027-01-04', time: '09:00', category: 'food', done: false },
    { id: 'a2', title: 'Place des Vosges', date: '2027-01-04', category: 'walk', done: false },
    { id: 'a3', title: 'Louvre highlights', date: '2027-01-04', category: 'museum', done: false },
    { id: 'a4', title: 'Already stamped', date: '2027-01-04', category: 'sight', done: true, doneAt: 5 },
  ],
}

// The stamping rules depend on the date, so the tests pin it: noon on day 2 of the trip unless a test says otherwise.
const DAY2 = new Date(2027, 0, 4, 12)
async function seed(page: Page, trip: unknown = TRIP, now: Date = DAY2) {
  await page.clock.install({ time: now })
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if (!localStorage.getItem('travelogue-v2-trips'))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: 't1' }))
  }, trip)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
const ticket = (page: Page, title: string) => page.locator('[data-stamp-ticket] button[aria-pressed]', { hasText: title })

const MULTI = {
  ...TRIP, start: '2027-01-02', end: '2027-01-06',
  activities: [
    { id: 'p1', title: 'Forgot the market', date: '2027-01-02', category: 'shopping', done: false },
    { id: 'p2', title: 'Forgot the park', date: '2027-01-03', category: 'nature', done: false },
    { id: 't1', title: 'Today brunch', date: '2027-01-04', category: 'food', done: false },
    { id: 'f1', title: 'Tomorrow tower', date: '2027-01-05', category: 'sight', done: false },
    { id: 'f2', title: 'Last day lunch', date: '2027-01-06', category: 'food', done: false },
  ],
}

test.describe('stamps by day', () => {
  test('every day is a plain list in date order: past and today can be stamped, later days are grayed', async ({ page }) => {
    await seed(page, MULTI)
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('group', { name: /Earlier days/ })).toHaveCount(0)
    await expect(page.locator('main summary')).toHaveCount(0) // nothing is folded away
    for (const title of ['Forgot the market', 'Forgot the park', 'Today brunch']) await expect(ticket(page, title)).toBeEnabled()
    const headings = await page.getByRole('main').getByRole('heading', { name: /January/ }).allTextContents()
    expect(headings.map((h) => h.trim())).toEqual(['Saturday, 2 January', 'Sunday, 3 January', 'Monday, 4 January', 'Tuesday, 5 January', 'Wednesday, 6 January'])
    await expect(page.getByText('You can stamp these on the day.')).toBeVisible()
    await expect(ticket(page, 'Tomorrow tower')).toBeDisabled()
    await expect(ticket(page, 'Last day lunch')).toBeDisabled()
  })

  test('a forgotten activity from an earlier day can be stamped, and unstamped, right on its day', async ({ page }) => {
    await seed(page, MULTI)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Forgot the market').click()
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(true)
    await page.waitForTimeout(1500)
    await expect(ticket(page, 'Forgot the market')).toHaveAttribute('aria-pressed', 'true')
    await ticket(page, 'Forgot the market').click()
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(false)
  })

  test('far into a long trip, today is brought into view', async ({ page }) => {
    const activities = Array.from({ length: 12 }, (_, i) => ({ id: `x${i}`, title: `Thing ${i}`, date: `2027-01-0${2 + Math.floor(i / 3)}`, category: 'food', done: false }))
    await page.setViewportSize({ width: 375, height: 560 })
    await seed(page, { ...MULTI, activities }, new Date(2027, 0, 5, 12))
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('heading', { name: 'Tuesday, 5 January' })).toBeInViewport()
  })

  test('a future activity stays unstamped even when forced', async ({ page }) => {
    await seed(page, MULTI)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Tomorrow tower').click({ force: true })
    await page.waitForTimeout(400)
    expect((await stored(page)).activities[3].done).toBe(false)
  })

  test('before the trip every day is grayed', async ({ page }) => {
    await seed(page, MULTI, new Date(2026, 11, 20, 12))
    await page.goto('/#/trip/t1/stamps')
    for (const title of ['Forgot the market', 'Today brunch', 'Last day lunch']) await expect(ticket(page, title)).toBeDisabled()
  })

  test('after the trip every day is still open for catch-up', async ({ page }) => {
    await seed(page, MULTI, new Date(2027, 1, 1, 12))
    await page.goto('/#/trip/t1/stamps')
    for (const title of ['Forgot the market', 'Today brunch', 'Last day lunch']) await expect(ticket(page, title)).toBeEnabled()
    await expect(page.getByText('You can stamp these on the day.')).toHaveCount(0)
  })
})

test.describe('stamps screen', () => {
  test('lists planned activities per day with progress; stamped ones stay on their day', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('heading', { name: 'Stamps' })).toBeVisible()
    await expect(page.getByText('1 of 4 activities stamped')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Monday, 4 January' })).toBeVisible()
    await expect(page.getByText('2nd day').first()).toBeVisible()
    await expect(ticket(page, 'Coffee in Le Marais')).toHaveAttribute('aria-pressed', 'false')
    await expect(ticket(page, 'Already stamped')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('navigation', { name: 'Trip navigation' })).toBeVisible()
  })

  test('tapping stamps at once, and the ticket stays where it is with its stamp; a second tap takes it off, with Undo', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    const t = ticket(page, 'Coffee in Le Marais')
    const pageY = () => t.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY))
    const before = await pageY()
    await t.click()
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(true)
    await expect(page.getByRole('status').filter({ hasText: 'Stamped: Coffee in Le Marais' })).toHaveCount(1)
    await expect(page.getByText('2 of 4 activities stamped')).toBeVisible()
    await page.waitForTimeout(2000)
    await expect(t).toHaveAttribute('aria-pressed', 'true')
    expect(await pageY()).toBe(before)
    await t.click()
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(false)
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(true)
  })

  test('works with the keyboard (Space) and exposes aria-pressed', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Louvre highlights').focus()
    await page.keyboard.press('Space')
    await expect.poll(async () => (await stored(page)).activities[2].done).toBe(true)
    await expect(ticket(page, 'Louvre highlights')).toHaveAttribute('aria-pressed', 'true')
  })

  test('a double tap does not instantly undo the stamp', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').dblclick()
    await page.waitForTimeout(200)
    expect((await stored(page)).activities[0].done).toBe(true)
  })

  test('a later tap while animating undoes the stamp', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    const t = ticket(page, 'Coffee in Le Marais')
    await t.click()
    await page.waitForTimeout(500)
    await t.click({ force: true })
    await expect.poll(async () => (await stored(page)).activities[0].done).toBe(false)
  })

  const running = (page: Page) => page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName).filter((n) => n?.startsWith('stamp-')))

  test('the stamp is a detailed mark: place, day and month, big enough to read', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    const done = ticket(page, 'Already stamped')
    const mark = done.getByTestId('stamp-mark')
    await expect(mark).toContainText('PARIS')
    await expect(mark).toContainText('4')
    await expect(mark).toContainText('JAN')
    expect((await mark.boundingBox())!.width).toBeGreaterThanOrEqual(64)
    await expect(ticket(page, 'Coffee in Le Marais').getByTestId('stamp-mark')).toBeHidden()
    expect(await running(page)).toEqual([]) // an old stamp does not slam again
  })

  test('the lettering sits inside the shape: between the middle circle and the inner outline, never across a line', async ({ page }) => {
    await seed(page, { ...TRIP, destination: 'Copenhagen' }) // ten letters: about the longest name before the code is used
    await page.goto('/#/trip/t1/stamps')
    const bad = await ticket(page, 'Already stamped').getByTestId('stamp-mark').evaluate((root) => {
      const svg = root.querySelector('svg')!
      const inner = svg.querySelector<SVGPathElement>('[data-ring=inner]')!
      const toInner = inner.transform.baseVal.consolidate()!.matrix, group = (inner.parentNode as SVGGElement).transform.baseVal.consolidate()!.matrix
      const back = group.multiply(toInner).inverse()
      const circle = svg.querySelector('circle')!.r.baseVal.value
      const out: string[] = []
      for (const text of svg.querySelectorAll('text')) {
        const size = parseFloat(text.getAttribute('font-size')!), cap = size * 0.72
        for (let i = 0; i < text.getNumberOfChars(); i++) {
          const a = text.getStartPositionOfChar(i), b = text.getEndPositionOfChar(i), turn = (text.getRotationOfChar(i) * Math.PI) / 180
          const curved = !!text.querySelector('textPath')
          for (const p of [a, b]) for (const h of [0, cap]) {
            const pt = new DOMPoint(p.x + Math.sin(turn) * h, p.y - Math.cos(turn) * h)
            const where = `${text.textContent}[${i}]`
            if (!inner.isPointInFill(pt.matrixTransform(back))) out.push(`${where} crosses the outline`)
            if (curved && Math.hypot(pt.x - 50, pt.y - 50) < circle + 0.5) out.push(`${where} crosses the circle`)
          }
        }
      }
      return [...new Set(out)]
    })
    expect(bad).toEqual([])
  })

  test('stamping slams the stamp down, jolts the ticket and splashes ink, then comes to rest', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').click()
    await expect.poll(async () => [...new Set(await running(page))].sort()).toEqual(['stamp-jolt', 'stamp-slam', 'stamp-splat'])
    await expect.poll(() => running(page), { timeout: 3000 }).toEqual([])
    await expect(ticket(page, 'Coffee in Le Marais').getByTestId('stamp-mark')).toBeVisible()
  })

  test('reduced motion puts the stamp on without the animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').click()
    await expect(ticket(page, 'Coffee in Le Marais')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('[data-stamp-ticket][data-phase="stamp"]')).toHaveCount(0)
    expect(await running(page)).toEqual([])
  })

  test('there is no add-activity button here: activities are only added on Today', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByRole('heading', { name: 'Stamps' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add activity' })).toHaveCount(0)
  })

  test('the dock shortcut on Stamps concludes the trip once it is over', async ({ page }) => {
    await seed(page, TRIP, new Date(2027, 0, 6, 9))
    await page.goto('/#/trip/t1/stamps')
    await dockShortcut(page)
    await expect(page).toHaveURL(/booklet\/new$/)
  })

  test('before the trip is over the dock shortcut says when concluding becomes possible', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await dockShortcut(page)
    await expect(page.getByRole('status').filter({ hasText: 'You can conclude this trip from 6 January' })).toBeVisible()
    await expect(page).toHaveURL(/stamps$/)
  })

  test('empty trip shows an empty state and no booklet shortcut', async ({ page }) => {
    await seed(page, { ...TRIP, activities: [] })
    await page.goto('/#/trip/t1/stamps')
    await expect(page.getByText('Nothing to stamp yet')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Conclude trip' })).toHaveCount(0)
  })

  test('unknown trip redirects home', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/nope/stamps')
    await expect(page).toHaveURL(/#\/$/)
  })

  test('stamps survive a reload', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').click()
    await page.waitForTimeout(5000)
    await page.reload()
    await expect(page.getByText('2 of 4 activities stamped')).toBeVisible()
  })

  test('has no horizontal overflow on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await seed(page)
    await page.goto('/#/trip/t1/stamps')
    await ticket(page, 'Coffee in Le Marais').click()
    await page.waitForTimeout(900)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
})
