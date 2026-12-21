import { expect, test, type Page } from '@playwright/test'
import { dockShortcut } from '../helpers/dock'
import { useDrawerLayout } from '../helpers/viewport'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }

type Act = { id: string; title: string; date: string; time?: string; category: string; done: boolean }
type Todo = { id: string; title: string; done: boolean }
function makeTrip(o: { start?: string; end?: string; activities?: Act[]; todos?: Todo[] } = {}) {
  return { id: 't1', destination: 'Paris', code: 'PAR', start: o.start ?? plus(-1), end: o.end ?? plus(3), colorIndex: 0, activities: o.activities ?? [], ideas: [], todos: o.todos ?? [], createdAt: 1 }
}
async function seed(page: Page, trip: ReturnType<typeof makeTrip>) {
  await page.addInitScript((t) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
  }, trip)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])

test.describe('today', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // the drawer layout is for narrow windows; wide-layout.spec.ts covers the panes
  test('the dock shortcut on Today (focus the tab, press Up) adds an activity; settings are reached from Home only', async ({ page }) => {
    await seed(page, makeTrip())
    await page.clock.install({ time: new Date(new Date().setHours(20, 30, 0, 0)) })
    await page.goto('/#/trip/t1')
    await expect(page.getByRole('button', { name: 'Profile and settings' })).toHaveCount(0)
    await dockShortcut(page)
    const dialog = page.getByRole('dialog', { name: 'Add activity' })
    // starts in the current part of the day (evening) so a spontaneous plan is ready to save
    await expect(dialog.getByRole('spinbutton', { name: 'Hour' })).toHaveAttribute('aria-valuetext', '19:00')
    await expect(dialog.getByRole('button', { name: 'Evening' })).toHaveAttribute('aria-pressed', 'true')
    await dialog.getByLabel('What are you doing?').fill('Night market')
    await dialog.getByRole('button', { name: 'Add to plan' }).click()
    expect((await stored(page)).activities[0]).toMatchObject({ title: 'Night market', date: plus(0), time: '19:00' })

    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page).toHaveURL(/#\/$/)
    await page.getByRole('button', { name: 'You' }).click()
    await expect(page.getByRole('heading', { name: 'You', level: 1 })).toBeVisible()
  })

  test('the dock shortcut in the morning adds an activity without a time', async ({ page }) => {
    await seed(page, makeTrip())
    await page.clock.install({ time: new Date(new Date().setHours(8, 0, 0, 0)) })
    await page.goto('/#/trip/t1')
    await dockShortcut(page)
    await expect(page.getByRole('dialog', { name: 'Add activity' }).getByRole('spinbutton', { name: 'Hour' })).toHaveAttribute('aria-valuetext', '')
  })

  test('the header badge shows only the destination; the ticket carries the dates with the year', async ({ page }) => {
    await seed(page, makeTrip({ start: '2027-01-03', end: '2027-01-05' }))
    await page.goto('/#/trip/t1')
    const header = page.getByRole('banner')
    await expect(header.getByText('Paris', { exact: true })).toBeVisible()
    await expect(header.getByText('Jan 2027')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Edit trip' })).toContainText('3–5 Jan 2027')
  })

  test('during the trip: header, ticket and numbered activities in time order', async ({ page }) => {
    await seed(page, makeTrip({ activities: [
      { id: 'b', title: 'Lunch', date: plus(0), time: '13:15', category: 'food', done: false },
      { id: 'a', title: 'Coffee', date: plus(0), time: '09:00', category: 'food', done: false },
      { id: 'c', title: 'Tomorrow thing', date: plus(1), category: 'other', done: false },
    ] }))
    await page.goto('/#/trip/t1')
    await expect(page.getByRole('heading', { name: 'Days', level: 1 })).toBeVisible()
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view') // mid-trip: the calm view
    await expect(page.getByRole('banner').getByText('Paris', { exact: true })).toBeVisible()
    await expect(page.getByText('Day 2 of 5')).toBeVisible()
    const items = page.getByRole('group', { name: 'Activities' }).getByRole('listitem')
    await expect(items).toHaveCount(2)
    await expect(items.nth(0)).toContainText('Coffee')
    await expect(items.nth(1)).toContainText('Lunch')
    await expect(page.getByText('Tomorrow thing')).toHaveCount(0)
  })

  test('before the trip: opens in edit mode with the countdown and an empty day; Done shows the calm empty state', async ({ page }) => {
    await seed(page, makeTrip({ start: plus(20), end: plus(23) }))
    await page.goto('/#/trip/t1')
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'edit')
    await expect(page.getByText('20 days to go')).toBeVisible()
    await expect(page.getByText('Nothing planned for this day yet.')).toBeVisible()
    await page.getByTestId('toggle-edit').click()
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view')
    await expect(page.getByText('Nothing planned for this day')).toBeVisible()
    await expect(page.getByText('Nothing planned for this day yet.')).toHaveCount(0)
  })

  test('before the trip it shows the nearest planned day', async ({ page }) => {
    await seed(page, makeTrip({ start: plus(20), end: plus(23), activities: [{ id: 'x', title: 'Louvre', date: plus(22), category: 'museum', done: false }] }))
    await page.goto('/#/trip/t1')
    await expect(page.getByText('Louvre')).toBeVisible()
  })

  test('after the trip: ended state', async ({ page }) => {
    await seed(page, makeTrip({ start: plus(-10), end: plus(-6) }))
    await page.goto('/#/trip/t1')
    await expect(page.getByText('Trip ended')).toBeVisible()
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'view')
  })

  test('to-do editing: a clear ring on every side, a save button, Escape cancels', async ({ page }) => {
    await seed(page, makeTrip({ todos: [{ id: 'd1', title: 'Pack clothes', done: false }] }))
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: 'Edit “Pack clothes”' }).click()
    const box = page.getByTestId('todo-editing')
    await expect(box).toBeVisible()
    await expect(box).toHaveCSS('box-shadow', /inset/) // an even inset ring (no clipped one-sided outline)
    await expect(page.getByLabel('To-do text')).toHaveCSS('outline-style', 'none')
    await page.getByLabel('To-do text').fill('Pack the big bag')
    await page.keyboard.press('Escape')
    expect((await stored(page)).todos[0].title).toBe('Pack clothes')
    await page.getByRole('button', { name: 'Edit “Pack clothes”' }).click()
    await page.getByLabel('To-do text').fill('Pack the big bag')
    await page.getByTestId('todo-save').click()
    await expect(page.getByTestId('todo-editing')).toHaveCount(0)
    expect((await stored(page)).todos[0].title).toBe('Pack the big bag')
  })

  test('to-dos: add, tick (turns done, then disappears), undo and persistence', async ({ page }) => {
    await seed(page, makeTrip({ todos: [{ id: 'd1', title: 'Pack clothes', done: false }] }))
    await page.goto('/#/trip/t1')
    await page.getByLabel('New to-do').fill('Charge power bank')
    await page.getByRole('button', { name: 'Add to-do' }).click()
    await page.getByLabel('New to-do').fill('Buy tickets')
    await page.getByLabel('New to-do').press('Enter')
    await expect(page.getByText('Buy tickets')).toBeVisible()
    expect((await stored(page)).todos.map((x: Todo) => x.title)).toEqual(['Pack clothes', 'Charge power bank', 'Buy tickets'])

    await page.getByRole('checkbox', { name: 'Mark “Pack clothes” as done' }).click()
    await expect(page.getByRole('checkbox', { name: 'Mark “Pack clothes” as not done' })).toBeChecked() // Done state
    await expect(page.getByRole('main').getByText('Pack clothes', { exact: true })).toHaveCount(0, { timeout: 3000 }) // Gone
    expect((await stored(page)).todos[0].done).toBe(true)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByRole('main').getByText('Pack clothes', { exact: true })).toBeVisible()
    expect((await stored(page)).todos[0].done).toBe(false)

    await page.getByRole('checkbox', { name: 'Mark “Pack clothes” as done' }).click()
    await expect(page.getByRole('main').getByText('Pack clothes', { exact: true })).toHaveCount(0, { timeout: 3000 })
    await page.reload()
    await expect(page.getByRole('main').getByText('Pack clothes', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Completed (1)' }).click()
    await expect(page.getByRole('main').getByText('Pack clothes', { exact: true })).toBeVisible()
    await page.getByRole('checkbox', { name: 'Mark “Pack clothes” as not done' }).click()
    expect((await stored(page)).todos[0].done).toBe(false)
  })

  test('"+" in the navbar adds an activity for the shown day', async ({ page }) => {
    await seed(page, makeTrip())
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: 'Add activity' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Add activity' })
    await dialog.getByLabel('What are you doing?').fill('Walk by the Seine')
    await dialog.getByRole('radio', { name: 'Nature & outdoors' }).click()
    await dialog.getByRole('button', { name: 'Add to plan' }).click()
    await expect(page.getByRole('group', { name: 'Activities' })).toContainText('Walk by the Seine')
    expect((await stored(page)).activities[0]).toMatchObject({ title: 'Walk by the Seine', category: 'nature', date: plus(0) })
  })

  test('tapping an activity edits it; "Add ideas to the idea drawer" opens the planner drawer; ticket opens trip sheet', async ({ page }) => {
    await seed(page, makeTrip({ activities: [{ id: 'a', title: 'Coffee', date: plus(0), time: '09:00', category: 'food', done: false }] }))
    await page.goto('/#/trip/t1')
    await page.getByRole('button', { name: /Coffee/ }).click()
    const edit = page.getByRole('dialog', { name: 'Edit activity' })
    await edit.getByLabel('What are you doing?').fill('Coffee and croissant')
    await edit.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Coffee and croissant')).toBeVisible()

    await page.getByRole('button', { name: 'Edit trip' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // the Ideas chip switches to edit mode and opens the drawer in one tap
    await page.getByRole('button', { name: /^Ideas, \d+ saved$/ }).click()
    await expect(page.getByTestId('days-view')).toHaveAttribute('data-mode', 'edit')
    await expect(page.getByRole('region', { name: 'Idea drawer' })).toBeVisible()
  })

  test('navbar has two tabs: Days and Stamps', async ({ page }) => {
    await seed(page, makeTrip())
    await page.goto('/#/trip/t1')
    const nav = page.getByRole('navigation', { name: 'Trip navigation' })
    await expect(nav.getByRole('link')).toHaveText(['Days', 'Stamps'])
    await nav.getByRole('link', { name: 'Stamps' }).click()
    await expect(page.getByRole('heading', { name: 'Stamps', level: 1 })).toBeVisible()
    await nav.getByRole('link', { name: 'Days' }).click()
    await expect(page.getByRole('heading', { name: 'Days', level: 1 })).toBeVisible()
  })

  test('missing trip redirects home', async ({ page }) => {
    await seed(page, makeTrip())
    await page.goto('/#/trip/nope')
    await expect(page).toHaveURL(/#\/$/)
  })
})
