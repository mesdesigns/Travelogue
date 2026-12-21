import { expect, test, type Page } from '@playwright/test'

// Desktop wheels (mouse devices only): the Home coverflow turns the trips, the day dial turns the days of a trip.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const act = (id: string, title: string, date: string) => ({ id, title, date, category: 'food', createdAt: 1 })
const trip = (id: string, destination: string, code: string, a: number, b: number, colorIndex: number, activities: unknown[] = []) => ({
  id, destination, code, start: plus(a), end: plus(b), colorIndex, createdAt: 1, activities, ideas: [], todos: [],
})
async function seed(page: Page) {
  await page.addInitScript(([trips]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips, selectedId: 't2' }))
  }, [[
    trip('t1', 'Berlin', 'BER', -20, -17, 3),
    trip('t2', 'Paris', 'PAR', 3, 7, 0, [act('a1', 'Louvre', plus(3)), act('a2', 'Seine walk', plus(5))]),
    trip('t3', 'Tokyo', 'TYO', 40, 48, 5),
  ]] as const)
}
test.beforeEach(async ({ page }, info) => {
  test.skip(!/desktop/.test(info.project.name), 'mouse devices only')
  await seed(page)
  await page.setViewportSize({ width: 1440, height: 900 })
})
const cover = (page: Page, id: string) => page.getByTestId(`cover-${id}`)
const centered = async (page: Page, id: string) => {
  const stage = (await page.getByTestId('trip-coverflow').boundingBox())!
  const b = (await cover(page, id).boundingBox())!
  return Math.abs(b.x + b.width / 2 - (stage.x + stage.width / 2))
}

test.describe('Home coverflow', () => {
  test('the selected trip is in the middle and the others are turned towards it', async ({ page }) => {
    await page.goto('/#/')
    await expect(page.getByTestId('trip-coverflow')).toBeVisible()
    await expect(cover(page, 't2')).toHaveAttribute('aria-current', 'true')
    await expect.poll(() => centered(page, 't2')).toBeLessThan(2)
    expect(await centered(page, 't1')).toBeGreaterThan(150)
    expect(await centered(page, 't3')).toBeGreaterThan(150)
    expect(await page.getByTestId('cover-t1').evaluate((el) => (el.parentElement as HTMLElement).style.transform)).toContain('rotateY(')
  })

  test('arrow keys, the buttons and the mouse wheel turn it; the middle cover is a link into the trip', async ({ page }) => {
    await page.goto('/#/')
    await cover(page, 't2').focus()
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => centered(page, 't3')).toBeLessThan(2)
    await expect(cover(page, 't3')).toBeFocused()
    await expect(page.getByTestId('cover-next')).toBeDisabled() // last trip
    await page.getByTestId('cover-prev').click()
    await expect.poll(() => centered(page, 't2')).toBeLessThan(2)
    await page.getByTestId('trip-coverflow').hover()
    await page.mouse.wheel(0, -120)
    await expect.poll(() => centered(page, 't1')).toBeLessThan(2)
    // the selection is remembered (it is the same "selected trip" as on the phone)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).selectedId)).toBe('t1')
    await page.keyboard.press('Home') // keyboard focus is on the prev button's neighbor; the group handles keys too
    await cover(page, 't1').click()
    await expect(page).toHaveURL(/#\/trip\/t1$/)
  })

  test('clicking a side cover turns it to the middle instead of opening it, dragging turns it too', async ({ page }) => {
    await page.goto('/#/')
    await cover(page, 't3').click()
    await expect(page).toHaveURL(/#\/$/)
    await expect.poll(() => centered(page, 't3')).toBeLessThan(2)
    const stage = (await page.getByTestId('trip-coverflow').boundingBox())!
    const y = stage.y + stage.height / 2, x = stage.x + stage.width / 2
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 80, y, { steps: 4 }); await page.mouse.move(x + 150, y, { steps: 4 })
    await page.waitForTimeout(250) // let go at rest: no fling, it settles on the nearest cover (one cover = 150px)
    await page.mouse.up()
    await expect(page).toHaveURL(/#\/$/) // the click that ends a drag is not a tap
    await expect.poll(() => centered(page, 't2')).toBeLessThan(2)
  })

  test('reduced motion: it jumps instead of springing', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#/')
    await page.getByTestId('cover-next').click()
    expect(await centered(page, 't3')).toBeLessThan(2) // already there, no waiting
  })
})

test.describe('Day dial', () => {
  const dial = (page: Page) => page.getByTestId('day-dial')
  const selectedDay = (page: Page) => dial(page).locator('[role=option][aria-selected=true]')

  test('Today: turning the dial shows another day of the trip', async ({ page }) => {
    await page.goto('/#/trip/t2')
    await expect(dial(page)).toBeVisible()
    await expect(selectedDay(page)).toHaveAttribute('data-day', plus(3)) // the trip has not started: the first day
    await expect(page.getByText('Louvre')).toBeVisible()
    await page.getByTestId('dial-next').click()
    await page.getByTestId('dial-next').click()
    await expect(selectedDay(page)).toHaveAttribute('data-day', plus(5))
    await expect(page.getByText('Seine walk')).toBeVisible()
    await expect(page.getByText('Louvre')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Day 3', level: 2 })).toBeVisible()
    // keyboard: arrows turn it back
    await dial(page).focus()
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft')
    await expect(selectedDay(page)).toHaveAttribute('data-day', plus(3))
    await expect(page.getByRole('heading', { name: 'Day 3' })).toHaveCount(0)
  })

  test('Planner: dial and day chips stay in step', async ({ page }) => {
    await page.goto('/#/trip/t2/planner')
    const chip = (n: number) => page.getByRole('button', { name: new RegExp(`, ${n} planned`) })
    await expect(chip(1).first()).toHaveAttribute('aria-pressed', 'true') // first day (Louvre)
    await page.getByTestId('dial-next').click()
    await page.getByTestId('dial-next').click()
    await expect(selectedDay(page)).toHaveAttribute('data-day', plus(5))
    await expect(page.getByRole('button', { pressed: true, name: /1 planned/ })).toHaveCount(1)
    await expect(page.getByText('Seine walk')).toBeVisible()
    // choosing a chip moves the dial
    await page.getByTestId('day-dial').locator('xpath=ancestor::main').getByRole('button', { name: /, 1 planned/ }).first().click()
    await expect(selectedDay(page)).toHaveAttribute('data-day', plus(3))
  })

  test('a dial with a single day cannot turn', async ({ page }) => {
    await page.addInitScript(() => {
      const raw = localStorage.getItem('travelogue-v2-trips')
      if (raw) { const o = JSON.parse(raw); o.trips[0].end = o.trips[0].start; localStorage.setItem('travelogue-v2-trips', JSON.stringify(o)) }
    })
    await page.goto('/#/trip/t1')
    await expect(page.getByTestId('dial-prev')).toBeDisabled()
    await expect(page.getByTestId('dial-next')).toBeDisabled()
  })
})
