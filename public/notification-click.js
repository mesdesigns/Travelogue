// Imported into the generated service worker (see vite.config.ts): tapping a reminder opens the app, or brings it back to the front.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) { if ('focus' in c) return c.focus() }
    return self.clients.openWindow(self.registration.scope)
  })())
})
