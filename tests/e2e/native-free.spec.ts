import { expect, test, type Page } from '@playwright/test'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const trip = {
  id: 't1', destination: 'Paris', code: 'PAR', start: iso(-1), end: iso(3), colorIndex: 2, createdAt: 1,
  activities: [{ id: 'a1', title: 'Louvre', date: iso(0), time: '10:00', category: 'culture', done: false }],
  ideas: [{ id: 'i1', title: 'Picnic', category: 'food' }],
  todos: [{ id: 'd1', title: 'Pack clothes', done: false }, { id: 'd2', title: 'Buy tickets', done: false }, { id: 'd3', title: 'Charge phone', done: false }],
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
async function seed(page: Page) {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    if (!localStorage.getItem('travelogue-v2-trips')) localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
  }, trip)
}
const NATIVE = 'select, input[type=time], input[type=date], input[type=color], input[type=month], input[type=datetime-local], input[type=range], datalist'

test.describe('no system pickers', () => {
  for (const [name, url, open] of [
    ['today', '/#/trip/t1', async (p: Page) => { void p }],
    ['add activity (time picker)', '/#/trip/t1', async (p: Page) => { await p.getByRole('navigation', { name: 'Trip navigation' }).getByRole('button', { name: 'Add activity' }).click() }],
    ['planner + ideas', '/#/trip/t1/planner?ideas=1', async (p: Page) => { void p }],
    ['edit trip + calendar', '/#/', async (p: Page) => { await p.getByTestId('add-trip').click(); await p.getByTestId('date-field').click() }],
    ['settings', '/#/settings', async (p: Page) => { void p }],
    ['accessibility', '/#/settings/accessibility', async (p: Page) => { void p }],
    ['language', '/#/settings/language', async (p: Page) => { void p }],
  ] as const) {
    test(`${name}: no select, time, date or colour inputs`, async ({ page }) => {
      await seed(page)
      await page.goto(url)
      await open(page)
      await page.waitForTimeout(400)
      await expect(page.locator(NATIVE)).toHaveCount(0)
    })
  }

  test('time picker: the − / + buttons set a time that is saved with the activity', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.getByRole('navigation', { name: 'Trip navigation' }).getByRole('button', { name: 'Add activity' }).click()
    await page.getByLabel('What are you doing?').fill('Dinner')
    await page.getByRole('button', { name: 'Evening' }).click()
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Hour later' }).click()
    await page.getByRole('button', { name: 'Minutes later' }).click()
    await expect(page.getByRole('spinbutton', { name: 'Hour' })).toHaveText('21')
    await expect(page.getByRole('spinbutton', { name: 'Minutes' })).toHaveText('05')
    for (const b of ['Hour later', 'Hour earlier', 'Minutes later', 'Minutes earlier']) {
      const box = (await page.getByRole('button', { name: b }).boundingBox())!
      expect(box.width, b).toBeGreaterThanOrEqual(44); expect(box.height, b).toBeGreaterThanOrEqual(44)
    }
    await page.getByRole('spinbutton', { name: 'Hour' }).press('ArrowDown')
    await expect(page.getByRole('spinbutton', { name: 'Hour' })).toHaveText('20')
    await page.getByRole('button', { name: 'Add to plan' }).click()
    await expect.poll(async () => (await stored(page)).activities.find((a: { title: string }) => a.title === 'Dinner')?.time).toBe('20:05')
  })
})

test.describe('delete to-dos by swiping', () => {
  async function swipeLeft(page: Page, title: string, distance: number) {
    const row = page.getByTestId('todo-row').filter({ hasText: title })
    await row.evaluate((el) => el.scrollIntoView({ block: 'center' })) // keep it clear of the floating navbar
    await page.waitForTimeout(150)
    const b = (await row.boundingBox())!
    const y = b.y + b.height / 2, x = b.x + b.width - 30
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - distance / 2, y, { steps: 5 })
    await page.mouse.move(x - distance, y, { steps: 5 })
    await page.mouse.up()
  }
  const titles = async (page: Page) => (await stored(page)).todos.map((x: { title: string }) => x.title)

  test('a long swipe left deletes the to-do and undo puts it back in place', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await swipeLeft(page, 'Buy tickets', 220)
    await expect(page.getByTestId('todo-row').filter({ hasText: 'Buy tickets' })).toHaveCount(0)
    expect(await titles(page)).toEqual(['Pack clothes', 'Charge phone'])
    await expect(page.getByRole('status')).toContainText('“Buy tickets” deleted')
    await page.getByRole('button', { name: 'Undo' }).click()
    expect(await titles(page)).toEqual(['Pack clothes', 'Buy tickets', 'Charge phone'])
    await expect(page.getByTestId('todo-row').filter({ hasText: 'Buy tickets' })).toBeVisible()
  })

  test('a short swipe springs back and deletes nothing; a swipe does not tick the to-do', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await swipeLeft(page, 'Pack clothes', 30)
    await page.waitForTimeout(500)
    expect(await titles(page)).toEqual(['Pack clothes', 'Buy tickets', 'Charge phone'])
    expect((await stored(page)).todos[0].done).toBe(false)
    // swiping from the tick button itself must not toggle it
    await page.getByRole('checkbox', { name: 'Mark “Charge phone” as done' }).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(150)
    const box = (await page.getByRole('checkbox', { name: 'Mark “Charge phone” as done' }).boundingBox())!
    await page.mouse.move(box.x + 24, box.y + 24); await page.mouse.down()
    await page.mouse.move(box.x - 20, box.y + 24, { steps: 6 }); await page.mouse.up()
    await page.waitForTimeout(400)
    expect((await stored(page)).todos[2].done).toBe(false)
  })

  test('keyboard: Delete on the tick button removes the to-do (with undo)', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1')
    await page.getByRole('checkbox', { name: 'Mark “Pack clothes” as done' }).focus()
    await page.keyboard.press('Delete')
    expect(await titles(page)).toEqual(['Buy tickets', 'Charge phone'])
    await page.getByRole('button', { name: 'Undo' }).click()
    expect(await titles(page)).toEqual(['Pack clothes', 'Buy tickets', 'Charge phone'])
  })
})
