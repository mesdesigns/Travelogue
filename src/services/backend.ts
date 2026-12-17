import { reactive } from 'vue'
import { loadJSON, saveJSON } from '@/utils/storage'
import { cloud } from './config'
import { CloudError, clearSession, deleteRemote, signInOrUp } from './supabase'
import { syncOnce } from './sync'

/**
 * Backend contract. There is NO real backend yet: `backend` below is an in-browser mock that behaves like
 * one (latency, failure modes) so every Figma state is reachable. When the real API exists, replace the
 * implementation of `backend` and keep this interface.
 *
 * Failure modes can be forced with the URL hash query or at runtime, e.g. `#/onboarding?mock=offline`
 * or `mockControl.mode = 'wrong-credentials'` (used by the e2e tests).
 */
export type MockMode = 'ok' | 'offline' | 'wrong-credentials'
export class BackendError extends Error {
  constructor(public code: 'unreachable' | 'credentials' | 'confirm-email', message?: string) { super(message ?? code) }
}

export interface Partner { name: string; status: 'joined' | 'waiting' }

export interface Backend {
  connect(input: { server: string; name: string; password: string }): Promise<{ name: string }>
  syncNow(): Promise<number> // resolves with the sync timestamp
  getPartner(): Promise<Partner | null>
  createInvite(): Promise<{ link: string }>
  removePartner(): Promise<void>
  deleteAccount(): Promise<void>
}

export const mockControl = reactive<{ mode: MockMode; latency: number }>({ mode: 'ok', latency: 900 })

const fromQuery = new URLSearchParams(location.hash.split('?')[1] ?? location.search).get('mock')
if (fromQuery === 'offline' || fromQuery === 'wrong-credentials' || fromQuery === 'ok') mockControl.mode = fromQuery

const wait = () => new Promise((r) => setTimeout(r, mockControl.latency))
const PARTNER_KEY = 'travelogue-v2-partner'

async function guard() {
  await wait()
  if (mockControl.mode === 'offline') throw new BackendError('unreachable')
}

const mockBackend: Backend = {
  async connect({ name }) {
    await guard()
    if (mockControl.mode === 'wrong-credentials') throw new BackendError('credentials')
    return { name }
  },
  async syncNow() { await guard(); return Date.now() },
  async getPartner() { return loadJSON<Partner | null>(PARTNER_KEY, null) },
  async createInvite() {
    await guard()
    saveJSON(PARTNER_KEY, { name: '', status: 'waiting' })
    return { link: `${location.origin}${location.pathname}#/join/${Math.random().toString(36).slice(2, 10)}` }
  },
  async removePartner() { await guard(); localStorage.removeItem(PARTNER_KEY) },
  async deleteAccount() { await guard(); localStorage.removeItem(PARTNER_KEY) },
}

/** Real sync through Supabase (only when built with VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). Partner features stay mocked. */
function mapError(e: unknown): never {
  if (e instanceof CloudError && (e.code === 'unreachable' || e.code === 'credentials' || e.code === 'confirm-email')) throw new BackendError(e.code)
  if (e instanceof CloudError && e.code === 'conflict') throw new BackendError('unreachable', 'conflict')
  throw e
}
const cloudBackend: Backend = {
  ...mockBackend,
  async connect({ name, password }) {
    try { return { name: await signInOrUp(name, password) } } catch (e) { mapError(e) }
  },
  async syncNow() { try { return await syncOnce() } catch (e) { mapError(e) } },
  async deleteAccount() {
    try { await deleteRemote() } catch (e) { mapError(e) }
    clearSession()
  },
}

export const backend: Backend = cloud.enabled ? cloudBackend : mockBackend
