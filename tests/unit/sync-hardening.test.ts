import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { parseSnapshot } from '@/utils/syncMerge'
import { signInOrUp } from '@/services/supabase'

const good = { id: 'y', destination: 'Z', code: 'ZZZ', start: '2027-01-01', end: '2027-01-02', colorIndex: 1, activities: [], ideas: [], todos: [], createdAt: 1 }
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s })

describe('parseSnapshot', () => {
  it('drops trips that are not usable (missing lists or dates), keeps good ones', () => {
    const snap = parseSnapshot({ trips: [{ id: 'x' }, null, 5, { ...good, id: 'a', activities: 'no' }, { ...good, id: 'b', start: undefined }, good] })
    expect(snap.trips.map((t) => t.id)).toEqual(['y'])
    const lean = parseSnapshot({ trips: [{ ...good, ideas: undefined, todos: undefined }] }).trips[0]
    expect(lean.ideas).toEqual([]); expect(lean.todos).toEqual([])
  })
  it('ignores a pool that is not a list of ideas', () => {
    expect(parseSnapshot({ trips: [], pool: 'nope' }).pool).toEqual([])
    expect(parseSnapshot({ trips: [], pool: [null, { id: 'p', title: 'T', category: 'food' }, 3] }).pool.map((i) => i.id)).toEqual(['p'])
  })
})

describe('signInOrUp errors', () => {
  beforeEach(() => localStorage.clear())
  it('a rate-limited sign-in is reported as unreachable, no sign-up is attempted', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn((i: RequestInfo | URL) => { calls.push(new URL(String(i)).pathname); return Promise.resolve(json({ error_code: 'over_request_rate_limit' }, 429)) }))
    await expect(signInOrUp('e@x.de', 'pw')).rejects.toMatchObject({ code: 'unreachable' })
    expect(calls).toEqual(['/auth/v1/token'])
  })
  it('an unconfirmed address is reported as confirm-email without a sign-up', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn((i: RequestInfo | URL) => { calls.push(new URL(String(i)).pathname); return Promise.resolve(json({ error_code: 'email_not_confirmed' }, 400)) }))
    await expect(signInOrUp('e@x.de', 'pw')).rejects.toMatchObject({ code: 'confirm-email' })
    expect(calls).toEqual(['/auth/v1/token'])
  })
})
