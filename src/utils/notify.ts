// System notifications. Everything runs on the device: there is no push server, so a reminder can only appear while the app (or the installed
// PWA) is alive in the background. The Settings screen says so. iOS only allows notifications for an installed home-screen app.
export type NotifyState = 'unsupported' | 'default' | 'granted' | 'denied'

export function notifyState(): NotifyState {
  try {
    if (typeof Notification === 'undefined') return 'unsupported'
    return Notification.permission
  } catch { return 'unsupported' }
}

/** Ask the browser. Must be called from a tap, or iOS and Safari refuse to show the prompt. */
export async function requestNotifications(): Promise<NotifyState> {
  if (notifyState() === 'unsupported') return 'unsupported'
  try { await Notification.requestPermission() } catch { /* very old Safari wants a callback: the state below is still right */ }
  return notifyState()
}

/** Show one. Returns false when nothing could be shown, so the caller does not count it as sent. */
export async function showNotification(title: string, body: string, tag: string): Promise<boolean> {
  if (notifyState() !== 'granted') return false
  const options: NotificationOptions = { body, tag, icon: `${import.meta.env.BASE_URL}icons/icon-192.png`, badge: `${import.meta.env.BASE_URL}icons/icon-monochrome-512.png` }
  try {
    // Android Chrome and installed iOS apps only accept notifications made through the service worker.
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) { await reg.showNotification(title, options); return true }
  } catch { /* fall through to the page-level API */ }
  try { new Notification(title, options); return true } catch { return false }
}
