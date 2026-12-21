import { reactive } from 'vue'
import { loadJSON, saveJSON } from '@/utils/storage'
import { cloud } from './config'
import { isAvatarImage } from '@/utils/avatar'
import {
  CloudError, acceptPartnerInvite, createPartnerInvite, deleteAccountRemote, deleteCloudData, fetchCloudSummary, fetchRemote, getPartnerRemote, removePartnerRemote, signInOrUp, signOutEverywhereRemote, signOutRemote,
  type CloudSummary,
} from './supabase'
import type { SyncSnapshot } from '@/utils/syncMerge'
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
  constructor(public code: 'unreachable' | 'credentials' | 'confirm-email' | 'invite-invalid' | 'own-invite' | 'already-linked', message?: string) { super(message ?? code) }
}

export interface Partner { name: string; status: 'joined' | 'waiting'; avatar?: string | null }

export interface Backend {
  connect(input: { server: string; name: string; password: string }): Promise<{ name: string }>
  syncNow(): Promise<number> // resolves with the sync timestamp
  getPartner(): Promise<Partner | null>
  createInvite(): Promise<{ link: string }>
  removePartner(): Promise<void>
  /** Joins the person who made the invite link with this code. */
  acceptInvite(code: string): Promise<{ name: string }>
  /** Ends the session. Trips stay on this device. */
  signOut(): Promise<void>
  deleteAccount(): Promise<void>
  /** What the server holds for this account (Cloud data screen). */
  getCloudSummary(): Promise<CloudSummary>
  /** The server's copy, to save as a file. Null when the server has nothing yet. */
  getCloudSnapshot(): Promise<SyncSnapshot | null>
  /** Removes the server's copy of the data; the account and every device's own data stay. */
  deleteCloudData(): Promise<void>
  /** Ends the session on every device (this one included). */
  signOutEverywhere(): Promise<void>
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
  async acceptInvite() { await guard(); throw new BackendError('invite-invalid') },
  async signOut() { /* nothing to end without a server */ },
  async deleteAccount() { await guard(); localStorage.removeItem(PARTNER_KEY) },
  // Without a server there is no cloud copy: these screens are only offered when cloud sync is built in.
  async getCloudSummary() { throw new BackendError('unreachable', 'no-cloud') },
  async getCloudSnapshot() { throw new BackendError('unreachable', 'no-cloud') },
  async deleteCloudData() { throw new BackendError('unreachable', 'no-cloud') },
  async signOutEverywhere() { throw new BackendError('unreachable', 'no-cloud') },
}

/** Real accounts, sync and travel partners through Supabase (only when built with VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). */
const MAPPED = ['unreachable', 'credentials', 'confirm-email', 'invite-invalid', 'own-invite', 'already-linked'] as const
function mapError(e: unknown): never {
  if (e instanceof CloudError && (MAPPED as readonly string[]).includes(e.code)) throw new BackendError(e.code as (typeof MAPPED)[number])
  if (e instanceof CloudError && e.code === 'conflict') throw new BackendError('unreachable', 'conflict')
  throw e
}
const cloudBackend: Backend = {
  async connect({ name, password }) {
    try { return { name: await signInOrUp(name, password) } } catch (e) { mapError(e) }
  },
  async syncNow() { try { return await syncOnce() } catch (e) { mapError(e) } },
  async getPartner() {
    try {
      const p = await getPartnerRemote()
      return p.status === 'none' ? null : { name: p.name ?? '', status: p.status, avatar: isAvatarImage(p.avatar) ? p.avatar : null }
    } catch (e) { mapError(e) }
  },
  async createInvite() {
    try {
      const code = await createPartnerInvite()
      return { link: `${location.origin}${location.pathname}#/join/${code}` }
    } catch (e) { mapError(e) }
  },
  async acceptInvite(code) {
    try { return { name: await acceptPartnerInvite(code) } } catch (e) { mapError(e) }
  },
  async removePartner() { try { await removePartnerRemote() } catch (e) { mapError(e) } },
  async signOut() { await signOutRemote() },
  async deleteAccount() { try { await deleteAccountRemote() } catch (e) { mapError(e) } },
  async getCloudSummary() { try { return await fetchCloudSummary() } catch (e) { mapError(e) } },
  async getCloudSnapshot() { try { return (await fetchRemote())?.snapshot ?? null } catch (e) { mapError(e) } },
  async deleteCloudData() { try { await deleteCloudData() } catch (e) { mapError(e) } },
  async signOutEverywhere() { try { await signOutEverywhereRemote() } catch (e) { mapError(e) } },
}

export const backend: Backend = cloud.enabled ? cloudBackend : mockBackend
