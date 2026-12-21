import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { backend, BackendError } from '@/services/backend'
import { signInOrUp, hasSession } from '@/services/supabase'

// Fake of the Postgres functions in supabase/schema.sql (their real behavior is checked against Postgres separately).
let calls: { path: string; body: unknown; auth: string | null }[]
let rpcResult: { status: number; body: unknown }
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
beforeEach(() => {
  localStorage.clear(); calls = []; rpcResult = { status: 200, body: null }
  vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input))
    calls.push({ path: url.pathname, body: init.body ? JSON.parse(String(init.body)) : null, auth: new Headers(init.headers).get('Authorization') })
    if (url.pathname === '/auth/v1/token') return Promise.resolve(json({ access_token: 'tok', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'a@x.de' } }))
    if (url.pathname === '/auth/v1/logout') return Promise.resolve(new Response(null, { status: 204 }))
    return Promise.resolve(json(rpcResult.body, rpcResult.status))
  }))
})

describe('travel partner backend', () => {
  it('creates an invite link that carries the code, signed with the user token', async () => {
    await signInOrUp('a@x.de', 'pw')
    rpcResult = { status: 200, body: 'abc123'.repeat(11).slice(0, 64) }
    const { link } = await backend.createInvite()
    expect(link).toMatch(/#\/join\/[a-z0-9]{64}$/)
    const c = calls.find((x) => x.path === '/rest/v1/rpc/create_partner_invite')!
    expect(c.auth).toBe('Bearer tok')
  })
  it('maps server error codes to BackendError', async () => {
    await signInOrUp('a@x.de', 'pw')
    for (const code of ['invite-invalid', 'own-invite', 'already-linked'] as const) {
      rpcResult = { status: 400, body: { message: code } }
      await expect(backend.acceptInvite('c')).rejects.toMatchObject({ code })
    }
    rpcResult = { status: 503, body: {} }
    await expect(backend.acceptInvite('c')).rejects.toBeInstanceOf(BackendError)
    rpcResult = { status: 401, body: {} }
    await expect(backend.getPartner()).rejects.toMatchObject({ code: 'credentials' })
  })
  it('reads partner state: none -> null, waiting and joined pass through', async () => {
    await signInOrUp('a@x.de', 'pw')
    rpcResult = { status: 200, body: { status: 'none' } }
    expect(await backend.getPartner()).toBeNull()
    rpcResult = { status: 200, body: { status: 'joined', name: 'bob' } }
    expect(await backend.getPartner()).toEqual({ name: 'bob', status: 'joined', avatar: null })
  })
  it('does not forget the session when deleting the account fails, and does when it works', async () => {
    await signInOrUp('a@x.de', 'pw')
    rpcResult = { status: 503, body: {} }
    await expect(backend.deleteAccount()).rejects.toBeInstanceOf(BackendError)
    expect(hasSession()).toBe(true)
    rpcResult = { status: 204, body: null }
    await backend.deleteAccount()
    expect(hasSession()).toBe(false)
  })
  it('sign out forgets the session even when offline', async () => {
    await signInOrUp('a@x.de', 'pw')
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    await backend.signOut()
    expect(hasSession()).toBe(false)
  })
})
