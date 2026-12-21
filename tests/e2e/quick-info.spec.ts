import { expect, test, type Page } from '@playwright/test'

// Press and hold on a trip ticket (Home) opens quick info: accommodation link, the next open activity, progress.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const act = (id: string, title: string, date: string, extra: object = {}) => ({ id, title, date, category: 'food', done: false, ...extra })
const trip = (id: string, destination: string, code: string, a: number, b: number, extra: object = {}) => ({
  id, destination, code, start: plus(a), end: plus(b), colorIndex: 0, createdAt: 1, activities: [], ideas: [], todos: [], ...extra,
})
async function seed(page: Page, settings: object = {}) {
  const trips = [
    trip('t1', 'Berlin', 'BER', -20, -17),
    trip('t2', 'Paris', 'PAR', 3, 7, {
      accommodationLink: 'https://booking.com/hotel/paris',
      todos: [{ id: 'd1', title: 'Passport', done: false }, { id: 'd2', title: 'Tickets', done: true }],
      activities: [act('a1', 'Louvre', plus(3), { done: true, time: '09:00' }), act('a2', 'Seine walk', plus(5), { time: '17:30', link: 'https://maps.google.com/?q=Seine' }), act('a3', 'Dinner', plus(4), { time: '19:00' })],
    }),
  ]
  await page.addInitScript(([s, tr]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, ...(s as object) }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, selectedId: 't2', trips: tr }))
  }, [settings, trips] as const)
}
const hold = async (page: Page, x: number, y: number, ms = 650) => { await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up() }
async function expectInfo(page: Page) {
  const dlg = page.getByRole('dialog', { name: /Quick info: Paris/ })
  await expect(dlg).toBeVisible()
  await expect(dlg.getByTestId('quick-next')).toContainText('Dinner') // next open one by date, not the stamped Louvre
  await expect(dlg.getByTestId('quick-accommodation')).toHaveAttribute('href', 'https://booking.com/hotel/paris')
  await expect(dlg.getByTestId('quick-stamped')).toContainText('1 of 3 stamped')
  await expect(dlg.getByTestId('quick-todos')).toContainText('1 open to-do')
  return dlg
}

test('desktop coverflow: hold a cover for quick info, a short click still opens the trip', async ({ page }, info) => {
  test.skip(!/desktop/.test(info.project.name), 'mouse devices only')
  await seed(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#/')
  const b = (await page.getByTestId('cover-t2').boundingBox())!
  await hold(page, b.x + b.width / 2, b.y + b.height / 2)
  await expectInfo(page)
  await expect(page).toHaveURL(/#\/$/) // the click that ends the hold did not open the trip
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByTestId('cover-t2').click()
  await expect(page).toHaveURL(/#\/trip\/t2/)
})

test('desktop coverflow: right click opens it too, and Open trip goes in', async ({ page }, info) => {
  test.skip(!/desktop/.test(info.project.name), 'mouse devices only')
  await seed(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#/')
  await page.getByTestId('cover-t2').click({ button: 'right' })
  const dlg = await expectInfo(page)
  await dlg.getByTestId('quick-open').click()
  await expect(page).toHaveURL(/#\/trip\/t2/)
})

test('phone wheel: hold the ticket for quick info; a plain tap still opens the trip', async ({ page }, info) => {
  test.skip(!/desktop/.test(info.project.name), 'pinned to the phone layout with a mouse')
  await seed(page, { layoutMode: 'mobile' })
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/#/')
  const card = page.getByRole('option', { name: /Paris/ })
  const b = (await card.boundingBox())!
  await hold(page, b.x + b.width / 2, b.y + b.height / 2)
  await expectInfo(page)
  await expect(page).toHaveURL(/#\/$/)
  await page.keyboard.press('Escape')
  await page.getByRole('option', { name: /Paris/ }).click()
  await expect(page).toHaveURL(/#\/trip\/t2/)
})
