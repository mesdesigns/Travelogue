import { test, expect } from '@playwright/test'

// Installed-app polish: the manifest must give Android launchers full-bleed + themed (monochrome) icons, the status-bar colour must
// follow dark screens, and the production CSP must not block anything the app does.
test.describe('install & edges', () => {
  test('manifest has full-bleed any icons, a maskable and a monochrome icon', async ({ page, request, baseURL }) => {
    await page.goto('/')
    const href = await page.locator('link[rel="manifest"]').getAttribute('href')
    test.skip(!href, 'dev server serves no manifest')
    const manifest = await (await request.get(new URL(href!, baseURL! + '/').toString())).json()
    const purposes = (manifest.icons as { purpose?: string; sizes: string }[]).map((i) => i.purpose)
    expect(purposes).toEqual(expect.arrayContaining(['any', 'maskable', 'monochrome']))
    expect(manifest.display).toBe('standalone')
    expect(manifest.id).toBeTruthy()
    for (const icon of manifest.icons as { src: string }[]) {
      const res = await request.get(new URL(icon.src, baseURL! + '/').toString())
      expect(res.ok(), icon.src).toBe(true)
    }
  })

  test('page colour is set on <html> and the theme colour follows dark screens', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: false })))
    await page.goto('/#/onboarding')
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#33302e')
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(242, 239, 233)')
  })

  test('theme colour is the light page colour on normal screens', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true })))
    await page.goto('/#/settings')
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f2efe9')
  })

  test('no horizontal overflow (no stray edge) on the main screens', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true })))
    for (const hash of ['/', '/settings', '/settings/trips']) {
      await page.goto('/#' + hash)
      await page.waitForTimeout(300)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over, hash).toBeLessThanOrEqual(0)
    }
  })

  test('the CSP (production build) blocks nothing the app does', async ({ page, baseURL }) => {
    const violations: string[] = []
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => ((window as any).__csp ??= []).push(`${e.violatedDirective} ${e.blockedURI}`))
      localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    })
    await page.goto('/')
    const hasCsp = await page.locator('meta[http-equiv="Content-Security-Policy"]').count()
    test.skip(!hasCsp, 'CSP is injected in production builds only')
    for (const hash of ['/', '/settings', '/settings/cloud', '/settings/privacy']) { await page.goto('/#' + hash); await page.waitForTimeout(250) }
    violations.push(...((await page.evaluate(() => (window as any).__csp ?? [])) as string[]))
    expect(violations).toEqual([])
    expect(baseURL).toBeTruthy()
  })
})
