// A partner invite link opened before signing in: remembered so the join continues right after sign-in.
const KEY = 'travelogue-v2-pending-invite'
export const CODE_RE = /^[a-f0-9]{32,128}$/

export function setPendingInvite(code: string) { try { localStorage.setItem(KEY, code) } catch { /* ignore */ } }
export function getPendingInvite(): string | null {
  try { const c = localStorage.getItem(KEY); return c && CODE_RE.test(c) ? c : null } catch { return null }
}
export function clearPendingInvite() { try { localStorage.removeItem(KEY) } catch { /* ignore */ } }
