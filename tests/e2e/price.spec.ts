import { expect, test, type Page } from '@playwright/test'

// An activity can carry a price; its currency starts as the one of the place the trip goes to.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

async function open(page: Page, destination: string) {
  await page.addInitScript((tr) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: tr.id }))
  }, {
    id: 't1', destination, code: 'TRP', start: plus(0), end: plus(3), colorIndex: 0, createdAt: 1,
    activities: [{ id: 'a1', title: 'Ramen', date: plus(0), time: '12:00', category: 'food', done: false }], ideas: [], todos: [],
  })
  await page.goto('/#/trip/t1')
  await page.getByTestId('days-view').waitFor()
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
const line = (page: Page) => page.getByTestId('days-view').locator('[data-id="a1"]')
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Edit activity' })

test('a price starts in the currency of the destination, shows on the line, survives a move to ideas, and can be removed', async ({ page }) => {
  await open(page, 'Tokyo')
  await line(page).click()
  await expect(dialog(page).getByTestId('currency')).toHaveAttribute('data-value', 'JPY')
  await dialog(page).getByLabel('Price (optional)').fill('1,200')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(line(page)).toContainText('¥1,200')
  await page.reload()
  await expect(line(page)).toContainText('¥1,200')

  await line(page).click()
  await dialog(page).getByRole('button', { name: 'Move back to ideas' }).click()
  await expect.poll(async () => (await stored(page)).ideas[0]).toMatchObject({ price: 1200, currency: 'JPY' })
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByTestId('days-view').getByTestId('activity-price')).toHaveText('¥1,200')

  await page.getByTestId('days-view').getByRole('button', { name: /Ramen/ }).click()
  await dialog(page).getByLabel('Price (optional)').fill('')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('activity-price')).toHaveCount(0)
  expect((await stored(page)).activities[0]).not.toHaveProperty('currency')
})

test('the currency can be changed, and a wrong amount is refused', async ({ page }) => {
  await open(page, 'Berlin')
  await line(page).click()
  await expect(dialog(page).getByTestId('currency')).toHaveAttribute('data-value', 'EUR')
  await dialog(page).getByLabel('Price (optional)').fill('cheap')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Enter an amount')
  await dialog(page).getByLabel('Price (optional)').fill('12,50')
  await dialog(page).getByTestId('currency').click()
  await dialog(page).getByRole('button', { name: 'CHF, Swiss Franc' }).click()
  await expect(dialog(page).getByTestId('currency-list')).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(line(page)).toContainText('CHF')
  expect((await stored(page)).activities[0]).toMatchObject({ price: 12.5, currency: 'CHF' })
})

// Delete -> Undo used to bring an activity back without its link and photo.
test('undoing a delete brings back the price and the link', async ({ page }) => {
  await open(page, 'London')
  await line(page).click()
  await dialog(page).getByLabel('Price (optional)').fill('8')
  await dialog(page).getByLabel('Link (optional)').fill('https://example.com/ramen')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await page.getByTestId('days-view').getByRole('button', { name: /Ramen/ }).click()
  await dialog(page).getByRole('button', { name: 'Delete activity' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await stored(page)).activities[0]).toMatchObject({ price: 8, currency: 'GBP', link: 'https://example.com/ramen' })
})

test('day and trip totals add up planned activities, and follow the chosen day', async ({ page }) => {
  await open(page, 'Tokyo')
  await expect(page.getByTestId('price-totals')).toHaveCount(0)
  const add = async (title: string, amount: string) => {
    await page.getByRole('button', { name: 'Add to Evening' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Add with more details' }).click()
    const sheet = page.getByRole('dialog', { name: 'Add activity' })
    await sheet.getByLabel('What are you doing?').fill(title)
    await sheet.getByLabel('Price (optional)').fill(amount)
    await sheet.getByRole('button', { name: 'Add to plan' }).click()
    await expect(sheet).toBeHidden()
  }
  await add('Izakaya', '3000')
  await add('Tower', '1200')
  await expect(page.getByTestId('day-total')).toHaveText('¥4,200')
  await expect(page.getByTestId('trip-total')).toHaveText('¥4,200')
  await page.getByTestId('day-dial').press('ArrowRight')
  await expect(page.getByTestId('day-total')).toHaveCount(0)
  await expect(page.getByTestId('trip-total')).toHaveText('¥4,200')
})

test('a booklet shows what each day and the whole trip cost', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    const act = (id: string, date: string, price: number) => ({ id, title: id, date, category: 'food', done: true, price, currency: 'EUR' })
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, selectedId: null, trips: [{
      id: 't1', destination: 'Berlin', code: 'BER', start: '2026-05-01', end: '2026-05-02', colorIndex: 0, createdAt: 1, ideas: [], todos: [],
      booklet: { createdAt: 2 }, activities: [act('a1', '2026-05-01', 10), act('a2', '2026-05-02', 2.5)],
    }] }))
  })
  await page.goto('/#/trip/t1/booklet')
  await expect(page.getByTestId('day-total')).toHaveText(['€10', '€2.50'])
  await expect(page.getByTestId('trip-total')).toHaveText('€12.50')
})

// The saved images are drawn on a canvas, so the test listens to what gets written on it.
test('the booklet images carry the day and trip totals', async ({ page }) => {
  await page.addInitScript(() => {
    const drawn: string[] = []
    Object.assign(window, { drawn })
    const write = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, max) { drawn.push(text); write.call(this, text, x, y, max) }
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    const act = (id: string, date: string, price: number) => ({ id, title: id, date, category: 'food', done: true, price, currency: 'EUR' })
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, selectedId: null, trips: [{
      id: 't1', destination: 'Berlin', code: 'BER', start: '2026-05-01', end: '2026-05-02', colorIndex: 0, createdAt: 1, ideas: [], todos: [],
      booklet: { createdAt: 2 }, activities: [act('a1', '2026-05-01', 10), act('a2', '2026-05-02', 2.5)],
    }] }))
  })
  await page.goto('/#/trip/t1/booklet')
  const drawn = () => page.evaluate(() => (window as unknown as { drawn: string[] }).drawn)
  await expect.poll(drawn).toContain('Trip total €12.50')
  expect(await drawn()).toEqual(expect.arrayContaining(['Day total €10', 'Day total €2.50']))
})

test('an empty part of the day invites adding to it, and the hint goes once it has something', async ({ page }) => {
  await open(page, 'Berlin')
  const hint = page.getByTestId('slot-hint-evening')
  await expect(page.getByTestId('slot-hint-afternoon')).toHaveCount(0) // the lunch is there
  await hint.click()
  const sheet = page.getByRole('dialog', { name: 'Add to Evening' })
  await sheet.getByRole('textbox').fill('Opera')
  await sheet.getByRole('button', { name: 'Add to plan' }).click()
  await expect(hint).toHaveCount(0)
})

test('the currency list can be searched by country, and Enter takes the first match without saving the sheet', async ({ page }) => {
  await open(page, 'Berlin')
  await line(page).click()
  await dialog(page).getByTestId('currency').click()
  const search = dialog(page).getByRole('textbox', { name: 'Search currency or country' })
  await search.fill('japan')
  await search.press('Enter')
  await expect(dialog(page).getByTestId('currency')).toHaveAttribute('data-value', 'JPY')
  await expect(dialog(page)).toBeVisible()
  await dialog(page).getByTestId('currency').click()
  await search.fill('zzzz')
  await expect(dialog(page).getByRole('status')).toHaveText('No currency found')
  await search.press('Escape')
  await expect(dialog(page).getByTestId('currency-list')).toHaveCount(0)
  await expect(dialog(page)).toBeVisible() // Escape closed the list only
})
