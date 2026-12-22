// Debug mode and the demo sandbox.
// The live app is never changed by the demo: in demo mode every storage key gets a "-demo" suffix (see storage.ts), cloud sync, the session and
// reminders are off, and the demo is filled with sample trips. Entering or leaving the demo flips one per-device flag and reloads the page,
// so no store ever holds both worlds. The real data is not read, written or deleted while you are in the demo.
import { ref, watch } from 'vue'

export const MODE_KEY = 'travelogue-v2-mode' // 'demo' while the sandbox is on; never suffixed
export const DEBUG_KEY = 'travelogue-v2-debug' // '1' while debug mode is on; never suffixed, shared by live and demo

function read(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

/** True for this page load. Changes only through enterDemo / leaveDemo, which reload. */
export const isDemo: boolean = read(MODE_KEY) === 'demo'
/** Suffix for every storage key of the data stores. */
export const KEY_SUFFIX = isDemo ? '-demo' : ''

/** Debug mode: shows the Debug page in settings. Per device. */
export const debugMode = ref(read(DEBUG_KEY) === '1')
watch(debugMode, (on) => {
  try { if (on) localStorage.setItem(DEBUG_KEY, '1'); else localStorage.removeItem(DEBUG_KEY) } catch { /* ignore */ }
})

function switchTo(demo: boolean): boolean {
  try {
    if (demo) localStorage.setItem(MODE_KEY, 'demo'); else localStorage.removeItem(MODE_KEY)
  } catch { return false } // storage refused: stay where we are rather than pretend
  window.location.hash = '#/'
  window.location.reload()
  return true
}
export const enterDemo = () => switchTo(true)
export const leaveDemo = () => switchTo(false)

/** Removes only the demo's own data and starts the demo again from the sample trips. */
export function resetDemo(): boolean {
  if (!isDemo) return false
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k && k.startsWith('travelogue') && k.endsWith('-demo')) localStorage.removeItem(k)
    }
  } catch { return false }
  window.location.hash = '#/'
  window.location.reload()
  return true
}
