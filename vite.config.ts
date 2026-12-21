import { defineConfig } from 'vitest/config'
import { loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

/**
 * Content-Security-Policy for the production page: scripts, styles, fonts and images only from the app itself,
 * and network requests only to the app and (when cloud sync is built in) the one Supabase address. A page cannot
 * send data anywhere else even if something were injected into it. (Styles allow inline because Vue sets style attributes.)
 */
function securityHeaders(supabaseUrl: string): Plugin {
  let origin = ''
  try { origin = supabaseUrl ? new URL(supabaseUrl).origin : '' } catch { /* not a URL: cloud sync stays off, see services/config.ts */ }
  const policy = [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
    `connect-src 'self'${origin ? ` ${origin}` : ''}`, "manifest-src 'self'", "worker-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
  ].join('; ')
  return {
    name: 'travelogue-security-headers',
    apply: 'build', // the dev server needs inline scripts and websockets for hot reload
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
    ],
  }
}

// Relative base so the build works from any GitHub Pages sub-path.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    vue(),
    securityHeaders(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL ?? ''),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'Travelogue',
        short_name: 'Travelogue',
        description: 'Plan trips, stamp activities as done and keep trips as booklets.',
        id: './',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        categories: ['travel', 'lifestyle'],
        orientation: 'portrait',
        background_color: '#f2efe9',
        theme_color: '#f2efe9',
        icons: [
          // Full-bleed squares (no transparent corners), so a launcher that does not mask never draws a border around them.
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          // Android 13+ themed icons recolor this silhouette to the user's wallpaper theme (only its shape/alpha is used).
          { src: 'icons/icon-monochrome-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
        ],
      },
      workbox: { importScripts: ['notification-click.js'], globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'], navigateFallback: 'index.html' },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'happy-dom', include: ['tests/unit/**/*.test.ts'] },
}))
