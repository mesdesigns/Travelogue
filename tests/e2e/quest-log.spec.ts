import { expect, test, type Page } from '@playwright/test'

// Days reads like a quest log: no Edit mode, add from a part of the day, move by tapping where it should go, one thread.
// Same look on every layout; only where things sit differs. The first block is the phone, the last tablet and desktop.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

async function open(page: Page) {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.addInitScript((tr) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: 'mobile' }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: tr.id }))
  }, {
    id: 't1', destination: 'Paris', code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 0, createdAt: 1, accommodationLink: 'https://example.com/hotel',
    activities: [{ id: 'a1', title: 'Coffee', date: plus(0), time: '09:00', category: 'food', done: false }],
    ideas: [{ id: 'i1', title: 'Louvre', category: 'culture' }], todos: [],
  })
  await page.goto('/#/trip/t1')
  await page.getByTestId('days-view').waitFor()
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0])
const slot = (page: Page, name: string) => page.getByTestId('days-view').getByRole('region', { name, exact: true })

test('one screen, no Edit button: every part of the day can be added to and activities can be dragged', async ({ page }) => {
  await open(page)
  await expect(page.getByTestId('toggle-edit')).toHaveCount(0)
  for (const p of ['Morning', 'Afternoon', 'Evening']) await expect(page.getByRole('button', { name: `Add to ${p}` })).toBeVisible()
  await expect(page.locator('[data-draggable="activity"]')).toHaveCount(1)
})

test('the first activity is well above the fold', async ({ page }) => {
  await open(page)
  const box = (await page.getByRole('button', { name: /Coffee/ }).boundingBox())!
  expect(box.y).toBeLessThan(450) // a few px of room: font metrics differ between macOS and the CI runner
  await expect(page.getByRole('link', { name: /accommodation/i })).toBeVisible()
})

test('the day arrow has room below the trip ticket', async ({ page }) => {
  await open(page)
  const ticket = (await page.getByTestId('trip-strip').boundingBox())!
  const arrow = (await page.getByTestId('dial-needle').boundingBox())!
  expect(arrow.y - (ticket.y + ticket.height)).toBeGreaterThanOrEqual(14)
})

test('add to a part of the day: one tap on an idea puts it there, with undo', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Add to Evening' }).click()
  const sheet = page.getByRole('dialog', { name: 'Add to Evening' })
  await sheet.getByRole('button', { name: /Louvre/ }).click()
  await expect(sheet).toBeHidden()
  await expect(slot(page, 'Evening').getByRole('button', { name: /Louvre/ })).toBeVisible()
  expect((await stored(page)).ideas).toHaveLength(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await stored(page)).ideas.length).toBe(1)
  expect((await stored(page)).activities).toHaveLength(1)
})

test('add to a part of the day: a typed activity lands in it; a typed time wins', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Add to Afternoon' }).click()
  const sheet = page.getByRole('dialog', { name: 'Add to Afternoon' })
  await sheet.getByLabel('What do you want to do?').fill('Boat ride')
  await sheet.getByRole('button', { name: 'Add to plan' }).click()
  await expect(slot(page, 'Afternoon').getByRole('button', { name: /Boat ride/ })).toBeVisible()
  await page.getByRole('button', { name: 'Add to Afternoon' }).click()
  await sheet.getByLabel('What do you want to do?').fill('Dinner at 20:15')
  await sheet.getByRole('button', { name: 'Add to plan' }).click()
  await expect(slot(page, 'Evening').getByRole('button', { name: /Dinner/ })).toBeVisible()
})

test('move: tap, Move, tap the place (another day too). The button says which time it will get', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /Coffee/ }).click()
  await page.getByRole('dialog', { name: 'Edit activity' }).getByRole('button', { name: 'Move', exact: true }).click()
  const bar = page.getByTestId('move-bar')
  await expect(bar).toContainText('Moving Coffee')
  await expect(page.getByRole('navigation', { name: 'Trip navigation' })).toBeHidden()
  await page.getByRole('option').nth(2).click() // tomorrow
  await expect(page.getByRole('option').nth(2)).toHaveAttribute('aria-selected', 'true')
  await page.waitForTimeout(500) // the dial settles
  await page.getByRole('button', { name: 'Move here: Afternoon, 14:00' }).click()
  await expect(bar).toBeHidden()
  await expect.poll(async () => (await stored(page)).activities[0]).toMatchObject({ date: plus(1), time: '14:00' })
  await expect(slot(page, 'Afternoon').getByRole('button', { name: /Coffee/ })).toBeFocused()
})

test('move: Escape cancels and nothing changes; To ideas takes it off the plan', async ({ page }) => {
  await open(page)
  const move = async () => {
    await page.getByRole('button', { name: /Coffee/ }).click()
    await page.getByRole('dialog', { name: 'Edit activity' }).getByRole('button', { name: 'Move', exact: true }).click()
  }
  await move()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('move-bar')).toBeHidden()
  expect((await stored(page)).activities[0]).toMatchObject({ date: plus(0), time: '09:00' })
  await move()
  await page.getByTestId('move-bar').getByRole('button', { name: 'To ideas' }).click()
  await expect.poll(async () => (await stored(page)).ideas.length).toBe(2)
  expect((await stored(page)).activities).toHaveLength(0)
})

test('dragging an idea out of the drawer leaves no see-through drawer over the day', async ({ page }) => {
  await open(page)
  await page.getByTestId('ideas-chip').click()
  const drawer = page.getByRole('region', { name: 'Ideas', exact: true })
  await drawer.waitFor()
  await page.waitForTimeout(500)
  const card = (await drawer.getByRole('button', { name: /Louvre/ }).boundingBox())!
  await page.mouse.move(card.x + 20, card.y + 20)
  await page.mouse.down()
  await page.mouse.move(card.x + 40, card.y - 120, { steps: 5 })
  await expect.poll(async () => (await page.getByTestId('ideas-surface').boundingBox())!.y).toBeGreaterThan(card.y + 40) // tucked down to its top line
  await page.mouse.up()
})

// The day reads like a quest log: what is next stands out, editing controls stay quiet.
async function openAtNoon(page: Page, extra: Record<string, unknown> = {}) {
  const now = new Date(); now.setHours(12, 0, 0, 0)
  await page.clock.setFixedTime(now)
  await page.setViewportSize({ width: 375, height: 667 })
  const act = (id: string, title: string, time: string, done = false) => ({ id, title, date: plus(0), time, category: 'food', done })
  await page.addInitScript((tr) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: 'mobile' }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: tr.id }))
  }, {
    id: 't1', destination: 'Paris', code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 0, createdAt: 1, ideas: [], todos: [],
    activities: [act('a1', 'Coffee', '09:00', true), act('a2', 'Museum', '14:00'), act('a3', 'Dinner', '19:00')],
    ...extra,
  })
  await page.goto('/#/trip/t1')
  await page.getByTestId('days-view').waitFor()
}

test('quest log: only the next activity is marked, finished ones say so', async ({ page }) => {
  await openAtNoon(page)
  await expect(page.getByRole('button', { name: /Museum/ })).toContainText('Next')
  await expect(page.getByTestId('days-view').getByText('Next', { exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: /Coffee/ }).getByRole('img', { name: 'Stamped' })).toBeVisible()
})

test('quest log: rows and add controls are quiet, but still easy to hit', async ({ page }) => {
  await openAtNoon(page)
  const add = page.getByRole('button', { name: 'Add to Morning' })
  await expect(add).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(add).toHaveText('')
  const box = (await add.boundingBox())!
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  await expect(page.getByRole('button', { name: /Dinner/ })).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

test('quest log: Move is reachable without scrolling the edit sheet', async ({ page }) => {
  await openAtNoon(page)
  await page.getByRole('button', { name: /Museum/ }).click()
  await expect(page.getByRole('button', { name: 'Move', exact: true })).toBeInViewport({ ratio: 1 })
})

// Each part of the day is self-contained: the line only ties together activities of the same part.
const DAY = [['a1', 'Coffee', '09:00'], ['a2', 'Louvre', '10:30'], ['a3', 'Seine', '11:15'], ['a4', 'Lunch', '13:00'], ['a5', 'Dinner', '19:00'], ['a6', 'Cruise', '21:00']]
  .map(([id, title, time]) => ({ id, title, date: plus(0), time, category: 'food', done: false }))

test('quest log: the line joins activities inside one part of the day and never crosses into another', async ({ page }) => {
  await openAtNoon(page, { activities: DAY })
  const lines = await page.locator('[data-drop-period]').evaluateAll((zones) => zones.map((z) => {
    const parts = [...z.querySelectorAll('[data-thread]')].map((e) => e.getBoundingClientRect()).sort((a, b) => a.top - b.top)
    const mids = [...z.querySelectorAll('[data-draggable]')].map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 })
    if (!parts.length) return 'none'
    const out: string[] = []
    if (Math.abs(parts[0].top - mids[0]) > 1.5) out.push('starts off the first dot by ' + (parts[0].top - mids[0]))
    for (let i = 1; i < parts.length; i++) if (parts[i].top - parts[i - 1].bottom > 0.6) out.push('break at ' + i)
    if (Math.abs(parts.at(-1)!.bottom - mids.at(-1)!) > 1.5) out.push('ends off the last dot by ' + (parts.at(-1)!.bottom - mids.at(-1)!))
    return out.join(', ') || 'joined'
  }))
  expect(lines).toEqual(['joined', 'none', 'joined']) // three in the morning, one at lunch, two in the evening
})

test('quest log: the last row of a part has room inside its block', async ({ page }) => {
  await openAtNoon(page, { activities: DAY })
  const room = await page.locator('[data-drop-period]').evaluateAll((zones) => zones.map((z) => {
    const rows = z.querySelectorAll('[data-draggable]')
    return z.getBoundingClientRect().bottom - parseFloat(getComputedStyle(z, '::before').bottom) - rows[rows.length - 1].getBoundingClientRect().bottom
  }))
  for (const r of room) expect(r).toBeGreaterThanOrEqual(4)
})

for (const width of [320, 375]) {
  test(`moving at ${width}px: every "Move here" stays inside its part of the day, nothing scrolls sideways`, async ({ page }) => {
    await openAtNoon(page, { activities: DAY })
    await page.setViewportSize({ width, height: 700 })
    for (const name of [/Coffee/, /Lunch/, /Dinner/]) {
      await page.getByRole('button', { name }).click()
      await page.getByRole('dialog', { name: 'Edit activity' }).getByRole('button', { name: 'Move', exact: true }).click()
      await expect(page.locator('[data-move-here]')).toHaveCount(2)
      const over = await page.locator('[data-move-here]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right - e.closest('[data-drop-period]')!.getBoundingClientRect().right))
      for (const o of over) expect(o).toBeLessThanOrEqual(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
      for (const b of await page.locator('[data-move-here]').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      await page.getByRole('button', { name: 'Cancel' }).click()
      await expect(page.getByTestId('move-bar')).toHaveCount(0)
    }
  })
}

test('at 320px the ideas tray shows its whole hint', async ({ page }) => {
  await openAtNoon(page, { ideas: [{ id: 'i1', title: 'Orsay', category: 'culture' }] })
  await page.setViewportSize({ width: 320, height: 640 })
  await page.getByTestId('ideas-chip').click()
  const hint = page.getByText('Tap one, then tap a spot')
  await expect(hint).toBeVisible()
  expect(await hint.evaluate((e) => e.scrollWidth - e.clientWidth + e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0)
})

test('quest log: Next is a quiet word, not a card or badge, and rows carry no grip', async ({ page }) => {
  await openAtNoon(page)
  const next = page.getByTestId('days-view').getByText('Next', { exact: true })
  await expect(next).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(next.locator('xpath=ancestor::button/..')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(page.getByRole('button', { name: /Dinner/ }).locator('svg')).toHaveCount(0)
})

test('the trip row is the ticket from the trips page', async ({ page }) => {
  await openAtNoon(page)
  const strip = page.getByTestId('trip-strip')
  await expect(strip.locator('.ticket')).toHaveCount(1)
  await expect(strip.locator('.ticket')).toContainText('PAR')
})

test('the ticket spans the row, its status stays on one line, and the accommodation button sits inside it', async ({ page }) => {
  await openAtNoon(page, { accommodationLink: 'https://example.com/hotel' })
  const strip = (await page.getByTestId('trip-strip').boundingBox())!
  const ticket = (await page.getByTestId('trip-strip').locator('.ticket').boundingBox())!
  expect(Math.round(ticket.width)).toBe(Math.round(strip.width))
  expect((await page.getByText('Day 2 of 5').boundingBox())!.height).toBeLessThan(30)
  const bed = (await page.getByTestId('accommodation-link').boundingBox())!
  expect(bed.x).toBeGreaterThan(ticket.x); expect(bed.x + bed.width).toBeLessThanOrEqual(ticket.x + ticket.width)
  expect(Math.min(bed.width, bed.height)).toBeGreaterThanOrEqual(44)
})

// ---- dragging: one clear target, nothing jumps, the line stays whole
async function dragCoffeeTo(page: Page, region: string) {
  await page.evaluate(() => window.scrollTo(0, 250)) // the day in the middle of the screen, clear of the auto-scroll edges
  const row = (await page.getByRole('button', { name: /Coffee/ }).boundingBox())!
  await page.mouse.move(row.x + row.width - 30, row.y + row.height / 2)
  await page.mouse.down()
  await page.mouse.move(row.x + row.width - 40, row.y + 10, { steps: 3 })
  const target = (await slot(page, region).boundingBox())!
  await page.mouse.move(target.x + target.width - 30, target.y + 22, { steps: 6 })
}
const tops = (page: Page) => page.getByTestId('days-view').evaluate((r) => [...r.querySelectorAll('h3, [data-id]')].map((e) => Math.round(e.getBoundingClientRect().top + scrollY)))

// The parts of the day must read as three separate places to drop: the thread steps aside and each gets its own surface.
const threads = (page: Page) => page.locator('[data-thread]').evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).opacity))])
const surfaces = (page: Page) => page.locator('[data-drop-period]').evaluateAll((els) => els.map((e) => {
  const c = getComputedStyle(e, '::before'), r = e.getBoundingClientRect()
  return { shown: c.content !== 'none' && c.opacity === '1', top: r.top + parseFloat(c.top || '0'), bottom: r.bottom - parseFloat(c.bottom || '0') }
}))

test('dragging: the thread fades away and each part of the day is its own block; dropping brings the thread back', async ({ page }) => {
  await openAtNoon(page, { activities: [{ id: 'a1', title: 'Coffee', date: plus(0), time: '09:00', category: 'food', done: false }, { id: 'a2', title: 'Louvre', date: plus(0), time: '10:30', category: 'food', done: false }] })
  await page.evaluate(() => window.scrollTo(0, 250))
  expect(await threads(page)).toEqual(['1'])
  expect((await surfaces(page)).map((z) => z.shown)).toEqual([false, false, false])
  const before = await tops(page)
  await dragCoffeeTo(page, 'Afternoon')
  await expect.poll(() => threads(page)).toEqual(['0'])
  await expect.poll(async () => (await surfaces(page)).map((z) => z.shown)).toEqual([true, true, true])
  const z = await surfaces(page)
  for (let i = 1; i < z.length; i++) expect(z[i].top - z[i - 1].bottom, 'gap between blocks').toBeGreaterThanOrEqual(6)
  expect(await tops(page)).toEqual(before) // nothing shifts under the finger
  await expect(page.getByRole('button', { name: /^Add to (Morning|Afternoon|Evening)$/ })).toHaveCount(0)
  await page.mouse.up()
  await expect.poll(() => threads(page)).toEqual([]) // one activity left in each part: nothing to join
  await expect.poll(async () => (await surfaces(page)).map((z) => z.shown)).toEqual([false, false, false])
})

test('dragging: every block has the same header (icon, name, landing time) and lines up with the page', async ({ page }) => {
  await openAtNoon(page, { activities: [{ id: 'a1', title: 'Coffee', date: plus(0), time: '09:00', category: 'food', done: false }] })
  await dragCoffeeTo(page, 'Evening')
  for (const [name, time] of [['Morning', '09:00'], ['Afternoon', '14:00'], ['Evening', '19:00']]) {
    await expect(slot(page, name).getByTestId('zone-icon')).toBeVisible()
    await expect(slot(page, name).getByTestId('zone-time')).toHaveText(time)
  }
  const boxes = await page.locator('[data-drop-period]').evaluateAll((els) => els.map((e) => {
    const c = getComputedStyle(e, '::before'), r = e.getBoundingClientRect()
    return { left: r.left + parseFloat(c.left), right: r.right - parseFloat(c.right), height: r.height }
  }))
  const day = (await page.getByTestId('days-view').getByRole('group', { name: 'Activities' }).boundingBox())!
  for (const b of boxes) {
    expect(Math.abs(b.left - day.x)).toBeLessThan(1)
    expect(Math.abs(b.right - day.x - day.width)).toBeLessThan(1)
    expect(b.height, 'even an empty part is a comfortable target').toBeGreaterThanOrEqual(72)
  }
  await page.mouse.up()
  await expect(page.getByTestId('zone-time')).toHaveCount(0)
})

test('dragging: the blocks are outlines on the page, with no white fill, over or not', async ({ page }) => {
  await openAtNoon(page)
  await dragCoffeeTo(page, 'Evening')
  await expect(slot(page, 'Evening')).toHaveClass(/is-over/)
  await page.waitForTimeout(400)
  const fills = await page.locator('[data-drop-period]').evaluateAll((els) => els.map((e) => {
    const c = getComputedStyle(e, '::before').backgroundColor
    const nums = c.match(/[\d.]+/g)!.map(Number)
    // alpha is the fourth number of rgba(), or what follows the slash of color(); plain rgb() is opaque
    return { colour: c, alpha: c.startsWith('rgb(') ? 1 : nums.length === 4 || c.includes('/') ? nums[nums.length - 1] : 1 }
  }))
  for (const f of fills) expect(f.alpha, f.colour).toBeLessThan(0.15)
  await page.mouse.up()
})

test('dragging: the part under the finger says where it lands and which time it gets', async ({ page }) => {
  await openAtNoon(page)
  await dragCoffeeTo(page, 'Evening')
  await expect(page.locator('.drag-ghost')).toContainText('Evening · 19:00') // on the card, so the finger and the card cannot hide it
  await expect(slot(page, 'Evening')).toHaveClass(/is-over/)
  await expect(slot(page, 'Afternoon')).not.toHaveClass(/is-over/)
  await page.mouse.up()
  await expect.poll(async () => (await stored(page)).activities.find((a: { id: string }) => a.id === 'a1').time).toBe('19:00')
})

test('dragging: the dragged card is compact and on screen, the ideas tray is one line', async ({ page }) => {
  await openAtNoon(page)
  await dragCoffeeTo(page, 'Afternoon')
  await page.waitForTimeout(500)
  const ghost = (await page.locator('.drag-ghost').boundingBox())!
  expect(ghost.width).toBeLessThanOrEqual(270)
  expect(ghost.x).toBeGreaterThanOrEqual(0); expect(ghost.x + ghost.width).toBeLessThanOrEqual(375)
  expect((await page.getByTestId('ideas-tray').boundingBox())!.height).toBeLessThanOrEqual(64)
  await page.mouse.up()
})

// ---- the same log on the wider layouts
for (const [layout, width, height] of [['tablet', 900, 1100], ['desktop', 1280, 800]] as const) {
  test.describe(`${layout}: the same quest log`, () => {
    test.beforeEach(async ({ page }, info) => {
      test.skip(info.project.name !== 'chromium-desktop', 'forced layout, one project is enough')
      const now = new Date(); now.setHours(12, 0, 0, 0)
      await page.clock.setFixedTime(now)
      await page.setViewportSize({ width, height })
      const act = (id: string, title: string, time: string, done = false) => ({ id, title, date: plus(0), time, category: 'food', done })
      await page.addInitScript(([tr, l]) => {
        if (localStorage.getItem('__seeded')) return
        localStorage.setItem('__seeded', '1')
        localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: l }))
        localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [tr], selectedId: 't1' }))
      }, [{
        id: 't1', destination: 'Paris', code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 0, createdAt: 1,
        activities: [act('a1', 'Coffee', '09:00', true), act('a2', 'Museum', '14:00'), act('a3', 'Tea', '15:00')], ideas: [{ id: 'i1', title: 'Louvre', category: 'culture' }], todos: [],
      }, layout] as const)
      await page.goto('/#/trip/t1')
      await page.getByTestId('days-view').waitFor()
    })

    test('no Edit mode: thread, next, add buttons and the ideas chip are all there at a glance', async ({ page }) => {
      await expect(page.getByTestId('toggle-edit')).toHaveCount(0)
      for (const p of ['Morning', 'Afternoon', 'Evening']) await expect(page.getByRole('button', { name: `Add to ${p}` })).toBeVisible()
      await expect(page.locator('[data-thread]').first()).toBeVisible()
      await expect(page.getByRole('button', { name: /Museum/ })).toContainText('Next')
      await expect(page.locator('[data-draggable="activity"]')).toHaveCount(3)
      await expect(page.getByTestId('ideas-chip')).toBeVisible()
      await expect(page.getByTestId('ideas-panel')).toHaveCount(0)
    })

    test('the layout keeps its own shape: day in the main column, trip and to-dos beside it', async ({ page }) => {
      const log = (await page.getByRole('group', { name: 'Activities' }).boundingBox())!
      const todos = (await page.getByRole('heading', { name: 'To-do' }).boundingBox())!
      expect(todos.x).toBeGreaterThan(log.x + log.width - 1)
      await expect(page.getByTestId(layout === 'desktop' ? 'trip-cover' : 'trip-strip')).toBeVisible()
    })

    test('the ideas chip opens and closes the ideas of this layout', async ({ page }) => {
      await page.getByTestId('ideas-chip').click()
      const plan = page.getByRole('region', { name: 'Ideas', exact: true })
      await expect(plan).toBeVisible()
      await expect(page.getByTestId('ideas-panel')).toHaveCount(layout === 'desktop' ? 1 : 0)
      await page.getByTestId('ideas-chip').click()
      await expect(plan).toHaveCount(0)
    })

    test('add to the evening, and the new line lights up', async ({ page }) => {
      await page.getByRole('button', { name: 'Add to Evening' }).click()
      await page.getByRole('dialog', { name: 'Add to Evening' }).getByRole('button', { name: /Louvre/ }).click()
      const row = slot(page, 'Evening').getByRole('button', { name: /Louvre/ })
      await expect(row).toBeVisible()
      await expect(row.locator('xpath=..')).toHaveClass(/quest-landed/)
      await expect(row.locator('xpath=..')).not.toHaveClass(/quest-landed/, { timeout: 4000 })
    })

    test('drag onto a part of the day, with the landing time on the card', async ({ page }) => {
      const row = (await page.getByRole('button', { name: /Coffee/ }).boundingBox())!
      await page.mouse.move(row.x + row.width - 30, row.y + row.height / 2)
      await page.mouse.down()
      await page.mouse.move(row.x + row.width - 40, row.y + 10, { steps: 3 })
      const target = (await slot(page, 'Evening').boundingBox())!
      await page.mouse.move(target.x + 120, target.y + 22, { steps: 6 })
      await expect(page.locator('.drag-ghost')).toContainText('Evening · 19:00')
      await expect(slot(page, 'Evening')).toHaveClass(/is-over/)
      await expect.poll(() => threads(page)).toEqual(['0'])
      await page.mouse.up()
      await expect.poll(() => threads(page)).toEqual(['1'])
      await expect.poll(async () => (await stored(page)).activities.find((a: { id: string }) => a.id === 'a1').time).toBe('19:00')
    })

    test('move by tapping: the bar is on screen and does not cover the target', async ({ page }) => {
      await page.getByRole('button', { name: /Coffee/ }).click()
      await page.getByRole('dialog', { name: 'Edit activity' }).getByRole('button', { name: 'Move', exact: true }).click()
      await expect(page.getByTestId('move-bar')).toBeInViewport({ ratio: 1 })
      await page.getByRole('button', { name: 'Move here: Evening, 19:00' }).click()
      await expect.poll(async () => (await stored(page)).activities.find((a: { id: string }) => a.id === 'a1').time).toBe('19:00')
    })
  })
}

test('running late: the activity stays marked "Next" for 15 minutes after its start', async ({ page }) => {
  await openAtNoon(page)
  const at = async (h: number, m: number) => {
    const t = new Date(); t.setHours(h, m, 0, 0)
    await page.clock.setFixedTime(t)
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  }
  const museum = page.getByRole('button', { name: /Museum/ })
  await at(14, 15)
  await expect(museum).toContainText('Next')
  await expect(museum.getByText('Museum')).toHaveClass(/text-ink/) // not greyed out as past while it is still the one
  await at(14, 16)
  await expect(museum).not.toContainText('Next')
})
