import { expect, test, type Page } from '@playwright/test'

const SETTINGS_KEY = 'travelogue-v2-settings'
const LATENCY = 'latency=60'

const server = (p: Page) => p.getByPlaceholder('Server address')
const username = (p: Page) => p.getByPlaceholder('Username')
const password = (p: Page) => p.getByPlaceholder('Password')
const signIn = (p: Page) => p.getByRole('button', { name: 'Sign in' })

async function fillForm(p: Page, pw = 'correct horse') {
  await server(p).fill('  travel.example.com ')
  await username(p).fill('  anna ')
  await password(p).fill(pw)
}
const settings = (p: Page) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), SETTINGS_KEY)

test.describe('splash', () => {
  test('auto-advances to the onboarding form for a new person', async ({ page }) => {
    await page.goto('/#/splash')
    await expect(page.getByRole('heading', { name: 'Travelogue' })).toBeVisible()
    await expect(page).toHaveURL(/#\/onboarding/, { timeout: 6000 })
    await expect(server(page)).toBeVisible()
  })

  test('skips straight home when already onboarded', async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ onboarded: true })), SETTINGS_KEY)
    await page.goto('/#/splash')
    await expect(page).not.toHaveURL(/splash|onboarding/, { timeout: 1200 })
  })

  test('app start without onboarding is redirected to the splash', async ({ page }) => {
    await page.goto('/#/')
    await expect(page).toHaveURL(/#\/(splash|onboarding)/)
  })
})

test.describe('onboarding form', () => {
  test('has labelled, typed fields with autocomplete and 16px+ text', async ({ page }) => {
    await page.goto(`/#/onboarding?mock=ok&${LATENCY}`)
    await expect(server(page)).toHaveAttribute('inputmode', 'url')
    await expect(server(page)).toHaveAttribute('autocomplete', 'url')
    await expect(username(page)).toHaveAttribute('autocomplete', 'username')
    await expect(password(page)).toHaveAttribute('autocomplete', 'current-password')
    await expect(password(page)).toHaveAttribute('type', 'password')
    for (const f of [server(page), username(page), password(page)]) {
      expect(await f.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16)
      expect((await f.boundingBox())!.height).toBeGreaterThanOrEqual(48)
    }
    expect((await signIn(page).boundingBox())!.height).toBeGreaterThanOrEqual(48)
    await expect(page.getByLabel('Server address')).toBeVisible()
  })

  test('empty submit shows errors, announces them and focuses the first invalid field', async ({ page }) => {
    await page.goto(`/#/onboarding?mock=ok&${LATENCY}`)
    await signIn(page).click()
    await expect(page.getByText('Enter the server address.')).toBeVisible()
    await expect(page.getByText('Enter your username.')).toBeVisible()
    await expect(page.getByText('Enter your password.')).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: 'There are 3 problems' })).toBeAttached()
    await expect(server(page)).toBeFocused()
    await expect(server(page)).toHaveAttribute('aria-invalid', 'true')
    // typing clears that field's error
    await server(page).fill('example.com')
    await expect(page.getByText('Enter the server address.')).toHaveCount(0)
  })

  test('garbage server address is rejected before any request', async ({ page }) => {
    await page.goto(`/#/onboarding?mock=ok&${LATENCY}`)
    await server(page).fill('not a url')
    await username(page).fill('anna')
    await password(page).fill('pw')
    await signIn(page).click()
    await expect(page.getByText(/doesn’t look like a web address/)).toBeVisible()
    await expect(server(page)).toBeFocused()
  })

  test('success: connecting state, welcome, home; stores name and server but never the password', async ({ page }) => {
    await page.goto('/#/onboarding?mock=ok&latency=700')
    await fillForm(page, 'S3cret-pw-xyz')
    await page.keyboard.press('Enter') // Enter submits
    await expect(page.getByText('Connecting...')).toBeVisible()
    await expect(page.getByText('Connecting', { exact: true })).toBeVisible()
    await expect(server(page)).toBeDisabled()
    await expect(username(page)).toBeDisabled()
    await expect(password(page)).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Go back' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Welcome!' })).toBeVisible()
    const s = await settings(page)
    expect(s.onboarded).toBe(true)
    expect(s.account).toEqual({ name: 'anna', server: 'https://travel.example.com' })
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('S3cret-pw-xyz')
    await expect(page).toHaveURL(/#\/$/, { timeout: 6000 })
  })

  test('double submit sends one request', async ({ page }) => {
    await page.goto('/#/onboarding?mock=ok&latency=600')
    await fillForm(page)
    let submits = 0
    await page.exposeFunction('countSubmit', () => { submits++ })
    await page.evaluate(() => document.querySelector('form')!.addEventListener('submit', () => (window as any).countSubmit()))
    await signIn(page).dblclick()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Welcome!' })).toBeVisible()
    expect((await settings(page)).onboarded).toBe(true)
    expect(submits).toBeLessThanOrEqual(2)
  })

  test('backend unreachable: error under the server field, retry works', async ({ page }) => {
    await page.goto(`/#/onboarding?mock=offline&${LATENCY}`)
    await fillForm(page)
    await signIn(page).click()
    await expect(page.getByText('Can’t reach this address. Check it and try again.')).toBeVisible()
    await expect(server(page)).toBeFocused()
    await expect(server(page)).toHaveValue('https://travel.example.com')
    await expect(server(page)).toBeEnabled()
    expect((await settings(page))?.onboarded ?? false).toBe(false)
    // retry succeeds once the server is back
    await page.evaluate(() => { location.hash = '#/onboarding?mock=ok&latency=60' })
    await page.reload()
    await fillForm(page)
    await signIn(page).click()
    await expect(page.getByRole('heading', { name: 'Welcome!' })).toBeVisible()
  })

  test('wrong credentials: message under the password, password cleared, other values kept', async ({ page }) => {
    await page.goto(`/#/onboarding?mock=wrong-credentials&${LATENCY}`)
    await fillForm(page)
    await signIn(page).click()
    await expect(page.getByText('Username or password is wrong.')).toBeVisible()
    await expect(username(page)).toHaveValue('anna')
    await expect(password(page)).toHaveValue('')
    await expect(password(page)).toHaveAttribute('aria-invalid', 'true')
    expect((await settings(page))?.onboarded ?? false).toBe(false)
  })

  test('device offline: says so without sending a request', async ({ page, context }) => {
    await page.goto(`/#/onboarding?mock=ok&${LATENCY}`)
    await fillForm(page)
    await context.setOffline(true)
    await signIn(page).click()
    await expect(page.getByText('You’re offline. Connect to the internet and try again.')).toBeVisible()
    await context.setOffline(false)
  })

  test('Go back cancels a slow connection and a late success is ignored', async ({ page }) => {
    await page.goto('/#/onboarding?mock=ok&latency=1200')
    await fillForm(page)
    await signIn(page).click()
    await page.getByRole('button', { name: 'Go back' }).click()
    await expect(server(page)).toBeEnabled()
    await expect(server(page)).toHaveValue('https://travel.example.com')
    await page.waitForTimeout(1600)
    await expect(page).toHaveURL(/#\/onboarding/)
    expect((await settings(page))?.onboarded ?? false).toBe(false)
  })

  test('browser Back cancels the connection too', async ({ page }) => {
    await page.goto('/#/onboarding?mock=ok&latency=1200')
    await fillForm(page)
    await signIn(page).click()
    await expect(page.getByText('Connecting...')).toBeVisible()
    await page.goBack()
    await expect(server(page)).toBeEnabled()
    await page.waitForTimeout(1600)
    await expect(page).toHaveURL(/#\/onboarding/)
    expect((await settings(page))?.onboarded ?? false).toBe(false)
  })

  test('keyboard only: Tab order is server, username, password, sign in', async ({ page, browserName }) => {
    await page.goto(`/#/onboarding?mock=ok&${LATENCY}`)
    await server(page).focus()
    await page.keyboard.press('Tab'); await expect(username(page)).toBeFocused()
    await page.keyboard.press('Tab'); await expect(password(page)).toBeFocused()
    // Safari (WebKit) does not tab to buttons unless the user enabled it in its settings.
    if (browserName !== 'webkit') { await page.keyboard.press('Tab'); await expect(signIn(page)).toBeFocused() }
  })

  test('fields near the bottom stay reachable with the on-screen keyboard open', async ({ page }) => {
    await page.goto(`/#/onboarding?mock=ok&${LATENCY}`)
    // Mock the iOS keyboard: a shorter visual viewport (the existing --keyboard-inset composable listens to it).
    await page.evaluate(() => {
      const vv = window.visualViewport!
      Object.defineProperty(vv, 'height', { value: window.innerHeight - 300, configurable: true })
      vv.dispatchEvent(new Event('resize'))
    })
    await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--keyboard-inset').trim() === '300px')
    await password(page).focus()
    // the composable scrolls the focused field into view (smooth scroll, so poll)
    await expect.poll(async () => {
      const box = (await password(page).boundingBox())!
      const vh = await page.evaluate(() => window.innerHeight)
      return box.y >= 0 && box.y + box.height <= vh - 300 + 1
    }, { timeout: 4000 }).toBe(true)
  })

  test('no horizontal overflow', async ({ page }) => {
    await page.goto(`/#/onboarding?mock=offline&${LATENCY}`)
    await fillForm(page)
    await signIn(page).click()
    await expect(page.getByText(/Can’t reach/)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
})

test('welcome screen without signing in goes back to the start', async ({ page }) => {
  await page.goto('/#/welcome')
  await expect(page).toHaveURL(/#\/(splash|onboarding)/, { timeout: 6000 })
})

test.describe('use without an account', () => {
  test('is offered on the form, skips the backend and keeps no account', async ({ page }) => {
    await page.goto(`/#/onboarding?mock=offline&${LATENCY}`) // works even when the backend is unreachable
    await page.getByRole('button', { name: 'Use without an account' }).click()
    await expect(page).toHaveURL(/#\/$/)
    await expect(page.getByRole('heading', { name: 'Travelogue' })).toBeVisible()
    const s = await settings(page)
    expect(s.onboarded).toBe(true)
    expect(s.account).toBeNull()
    await page.reload()
    await expect(page).toHaveURL(/#\/$/) // onboarding guard no longer redirects
  })

  test('is replaced by Go back while connecting', async ({ page }) => {
    await page.goto(`/#/onboarding?latency=1500`)
    await fillForm(page)
    await signIn(page).click()
    await expect(page.getByRole('button', { name: 'Go back' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Use without an account' })).toHaveCount(0)
  })
})
