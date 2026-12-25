import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// The ideas drawer is the pocket beside the plan: it must never hide the day. Tap an idea, then tap where it goes.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
const slot = (page: Page, name: string) => page.getByTestId('days-view').getByRole('region', { name, exact: true })
const tray = (page: Page) => page.getByRole('region', { name: 'Ideas', exact: true })
const surface = (page: Page) => page.getByTestId('ideas-surface')
const settle = (page: Page) => page.waitForTimeout(800)

async function open(page: Page, layout: 'mobile' | 'desktop', width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.addInitScript(([tr, l]) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: l }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: 't1' }))
  }, [{
    id: 't1', destination: 'Paris', code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 0, createdAt: 1, todos: [],
    activities: [{ id: 'a1', title: 'Coffee', date: plus(0), time: '09:00', category: 'food', done: false }],
    ideas: [{ id: 'i1', title: 'Louvre', category: 'culture' }, { id: 'i2', title: 'Seine walk', category: 'nature' }],
  }, layout] as const)
  await page.goto('/#/trip/t1')
  await page.getByTestId('days-view').waitFor()
  await page.getByTestId('ideas-chip').click()
  await tray(page).waitFor()
  await settle(page)
}

test.describe('phone', () => {
  test.beforeEach(({ page }) => open(page, 'mobile', 375, 667))

  test('the tray is small and all three parts of the day stay visible above it', async ({ page }) => {
    const t = (await surface(page).boundingBox())!
    expect(t.height).toBeLessThan(240)
    for (const p of ['Morning', 'Afternoon', 'Evening']) {
      const h = (await slot(page, p).getByRole('heading', { name: p }).boundingBox())!
      expect(h.y, p).toBeGreaterThanOrEqual(0)
      expect(h.y + h.height, p).toBeLessThan(t.y)
    }
  })

  test('tap an idea, tap a spot: it is planned there, with its time named first; the tray stays', async ({ page }) => {
    await tray(page).getByRole('button', { name: /Louvre/ }).click()
    await expect(tray(page)).toContainText('Tap where “Louvre” goes')
    await expect(tray(page).getByRole('button', { name: /Louvre/ })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Put here: Evening, 19:00' }).click()
    await expect(slot(page, 'Evening').getByRole('button', { name: /Louvre/ })).toBeVisible()
    await expect(tray(page)).toBeVisible()
    await expect(tray(page).getByRole('button', { name: /Louvre/ })).toHaveCount(0)
    expect((await stored(page)).activities[1]).toMatchObject({ title: 'Louvre', date: plus(0), time: '19:00' })
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(async () => (await stored(page)).ideas.length).toBe(2)
  })

  test('picking an idea shifts nothing, and all three spots are reachable above the tray', async ({ page }) => {
    const tops = () => page.getByTestId('days-view').evaluate((r) => [...r.querySelectorAll('h3, [data-id]')].map((e) => Math.round(e.getBoundingClientRect().top + scrollY)))
    const before = await tops()
    await tray(page).getByRole('button', { name: /Louvre/ }).click()
    await settle(page)
    expect(await tops()).toEqual(before)
    const t = (await surface(page).boundingBox())!
    for (const b of await page.getByRole('button', { name: /^Put here/ }).all()) {
      const box = (await b.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(44)
      // one line of text: two wrapped lines still fit inside 44px, so look at the text itself
      expect(await b.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); const mids = [...r.getClientRects()].map((c) => c.top + c.height / 2); return Math.max(...mids) - Math.min(...mids) })).toBeLessThan(8)
      expect(box.y + box.height).toBeLessThanOrEqual(t.y)
    }
  })

  test('the dial still switches days, for a picked idea too, without closing the tray', async ({ page }) => {
    await tray(page).getByRole('button', { name: /Louvre/ }).click()
    await page.getByRole('option').nth(2).click() // tomorrow
    await expect(page.getByRole('option').nth(2)).toHaveAttribute('aria-selected', 'true')
    await settle(page)
    await page.getByRole('button', { name: 'Put here: Morning' }).click()
    await expect.poll(async () => (await stored(page)).activities.at(-1)).toMatchObject({ title: 'Louvre', date: plus(1) })
  })

  test('Escape puts a picked idea back first, then closes the tray; Details opens its sheet', async ({ page }) => {
    await tray(page).getByRole('button', { name: /Louvre/ }).click()
    await page.keyboard.press('Escape')
    await expect(tray(page)).toBeVisible()
    await expect(page.getByRole('button', { name: /^Put here/ })).toHaveCount(0)
    await tray(page).getByRole('button', { name: /Louvre/ }).click()
    await tray(page).getByRole('button', { name: 'Details' }).click()
    await expect(page.getByRole('dialog', { name: 'Plan this idea' })).toBeVisible()
  })

  test('tags only once you start writing', async ({ page }) => {
    await expect(tray(page).getByRole('radiogroup')).toBeHidden()
    await tray(page).getByRole('textbox').focus()
    await expect(tray(page).getByRole('radiogroup')).toBeVisible()
  })

  test('dragging an activity tucks the tray to a strip; dropping it there keeps it as an idea', async ({ page }) => {
    const before = (await surface(page).boundingBox())!
    const row = (await page.getByRole('button', { name: /Coffee/ }).boundingBox())!
    await page.mouse.move(row.x + row.width - 30, row.y + row.height / 2)
    await page.mouse.down()
    await page.mouse.move(row.x + row.width - 40, row.y + 40, { steps: 3 })
    await expect.poll(async () => (await surface(page).boundingBox())!.y).toBeGreaterThan(before.y + 80)
    await expect(tray(page)).toContainText('Drop to keep as an idea')
    await expect(page.getByTestId('ideas-tray')).toHaveCount(0) // one drop spot, not two
    await settle(page)
    const strip = (await surface(page).boundingBox())!
    await page.mouse.move(180, strip.y + 24, { steps: 8 })
    await page.mouse.up()
    await expect.poll(async () => (await stored(page)).ideas.length).toBe(3)
    expect((await stored(page)).activities).toHaveLength(0)
  })
})

test.describe('desktop', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium-desktop', 'forced layout, one project is enough')
    await open(page, 'desktop', 1280, 800)
  })

  test('the panel is only as tall as it needs, and the whole day stays visible', async ({ page }) => {
    const t = (await surface(page).boundingBox())!
    expect(t.height).toBeLessThan(270)
    const h = (await slot(page, 'Evening').getByRole('heading').boundingBox())!
    expect(h.y + h.height).toBeLessThan(t.y)
  })

  test('tap an idea, tap a spot', async ({ page }) => {
    await tray(page).getByRole('button', { name: /Louvre/ }).click()
    await page.getByRole('button', { name: 'Put here: Afternoon, 14:00' }).click()
    await expect(slot(page, 'Afternoon').getByRole('button', { name: /Louvre/ })).toBeVisible()
  })
})

// The drawer keeps its dark identity: an ink tray holding light idea cards, in theme colors only.
const INK = 'rgb(43, 36, 29)', BG = 'rgb(242, 239, 233)', PICKED = 'rgb(73, 69, 65)'
const bgOf = (l: import('@playwright/test').Locator) => l.evaluate((e) => getComputedStyle(e).backgroundColor)

for (const [name, layout, width, height] of [['phone', 'mobile', 375, 667], ['desktop', 'desktop', 1280, 800]] as const) {
  test.describe(`${name}: dark drawer`, () => {
    test.beforeEach(({ page }) => open(page, layout, width, height))

    test('ink tray, light cards, a picked card stands out, and everything stays readable', async ({ page }) => {
      const drawer = page.getByTestId('ideas-surface')
      const card = drawer.getByRole('button', { name: /Louvre/ })
      expect(await bgOf(drawer)).toBe(INK)
      expect(await bgOf(card)).toBe(BG)
      const audit = async () => (await new AxeBuilder({ page }).include('[data-testid=ideas-surface]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map((v) => v.id)
      expect(await audit()).toEqual([])
      await card.click()
      await expect.poll(() => bgOf(card)).toBe(PICKED)
      expect(await audit()).toEqual([])
    })
  })
}
