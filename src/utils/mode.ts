// Developer mode and the test sandbox.
// Developer mode is hidden: it is unlocked by tapping the version in Settings -> About seven times (utils/devUnlock.ts) and adds "Developer options" to settings.
// The sandbox never changes the live app: in the sandbox every storage key gets a "-demo" suffix (see storage.ts; the suffix keeps its old name so existing
// sandboxes survive), cloud sync, the session and reminders are off. It starts with sample trips or empty (to try onboarding). Entering or leaving flips one
// per-device flag and reloads the page, so no store ever holds both worlds. The real data is not read, written or deleted while you are in the sandbox.
import { ref, watch } from 'vue'

export const MODE_KEY = 'travelogue-v2-mode' // 'demo' (sample trips) or 'demo-empty' while the sandbox is on; never suffixed
export const DEBUG_KEY = 'travelogue-v2-debug' // '1' while developer mode is unlocked; never suffixed, shared by live and sandbox

function read(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

export type SandboxKind = 'sample' | 'empty'
const stored = read(MODE_KEY)
/** Which sandbox this page load is in, or null in the live app. Changes only through enterSandbox / leaveSandbox, which reload. */
export const sandboxKind: SandboxKind | null = stored === 'demo' ? 'sample' : stored === 'demo-empty' ? 'empty' : null
export const isSandbox: boolean = sandboxKind !== null
/** Suffix for every storage key of the data stores. */
export const KEY_SUFFIX = isSandbox ? '-demo' : ''

/** Developer mode: shows Developer options in settings. Per device. */
export const devMode = ref(read(DEBUG_KEY) === '1')
watch(devMode, (on) => {
  try { if (on) localStorage.setItem(DEBUG_KEY, '1'); else localStorage.removeItem(DEBUG_KEY) } catch { /* ignore */ }
})

function switchTo(value: string | null): boolean {
  try {
    if (value) localStorage.setItem(MODE_KEY, value); else localStorage.removeItem(MODE_KEY)
  } catch { return false } // storage refused: stay where we are rather than pretend
  window.location.hash = '#/'
  window.location.reload()
  return true
}
export const enterSandbox = (kind: SandboxKind = 'sample') => switchTo(kind === 'empty' ? 'demo-empty' : 'demo')
export const leaveSandbox = () => switchTo(null)

/** Removes only the sandbox's own data and starts it again (same kind). */
export function resetSandbox(): boolean {
  if (!isSandbox) return false
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k && k.startsWith('travelogue') && k.endsWith('-demo')) localStorage.removeItem(k)
    }
  } catch { return false }
  try { indexedDB.deleteDatabase('travelogue-v2-photos-demo') } catch { /* no photos to remove */ }
  window.location.hash = '#/'
  window.location.reload()
  return true
}
