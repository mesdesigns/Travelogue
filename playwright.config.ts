import { defineConfig, devices } from '@playwright/test'

// BASE_URL=http://localhost:5173 npx playwright test   -> run against a running dev server
// (default) builds the production bundle and serves it with `vite preview`.
const external = process.env.BASE_URL
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: external ?? 'http://localhost:4173', trace: 'retain-on-failure' },
  webServer: external ? undefined : { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 180_000 },
  projects: [
    // The desktop browsers run at 900px wide: with a mouse that is the TABLET layout (dock + drawers), which is what the
    // screen-by-screen specs exercise. The desktop layout (sidebar shell) has its own specs that set their own size:
    // layout.spec.ts and wide-layout.spec.ts.
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 900, height: 800 } } },
    { name: 'iphone-se', use: { ...devices['iPhone SE'] } },          // 375x667 WebKit
    { name: 'iphone-14-pro-max', use: { ...devices['iPhone 14 Pro Max'] } }, // 430x932 WebKit
    { name: 'pixel-7', use: { ...devices['Pixel 7'] } },               // Chromium Android
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'], viewport: { width: 900, height: 800 } } },
    { name: 'galaxy-fold-narrow', use: { ...devices['Pixel 7'], viewport: { width: 320, height: 640 } } },
  ],
})
