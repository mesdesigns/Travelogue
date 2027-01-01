import { onBeforeUnmount, ref } from 'vue'
import { todayISO } from '@/utils/dates'
import { pad2 } from '@/utils/planner'

export const readClock = () => { const d = new Date(); return { date: todayISO(), time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}` } }

/** Today's date and time, kept current while the screen stays open and right away when a sleeping phone wakes. */
export function useClock() {
  const now = ref(readClock())
  const refresh = () => { now.value = readClock() }
  const timer = setInterval(refresh, 30_000)
  document.addEventListener('visibilitychange', refresh)
  onBeforeUnmount(() => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) })
  return now
}
