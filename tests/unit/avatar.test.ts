import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { syncOnce } from '@/services/sync'
import { signInOrUp } from '@/services/supabase'
import { useSettingsStore } from '@/stores/settings'
import { AVATAR_MAX_CHARS, imageFingerprint, isAvatarImage, parseAvatar } from '@/utils/avatar'
import { clampCrop, coverScale, MAX_ZOOM, sourceRect, zoomAround } from '@/utils/avatarCrop'
import { installFakeCloud, newDevice, type FakeCloud } from '../helpers/fakeCloud'

const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
const IMG2 = 'data:image/png;base64,iVBORw0KGgo='
let cloud: FakeCloud
beforeEach(() => { cloud = installFakeCloud() })

describe('the stored picture', () => {
  it('accepts only small image data URLs', () => {
    expect(isAvatarImage(IMG)).toBe(true)
    for (const bad of ['https://evil.test/a.jpg', 'javascript:alert(1)', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 'data:image/jpeg;base64,', 42, null, undefined,
      'data:image/jpeg;base64,' + 'A'.repeat(AVATAR_MAX_CHARS)]) expect(isAvatarImage(bad)).toBe(false)
  })
  it('turns old icon avatars and garbage into "no photo" instead of throwing', () => {
    expect(parseAvatar({ glyph: 'fox', color: '#be123c' })).toEqual({ image: null })
    expect(parseAvatar('x')).toEqual({ image: null })
    expect(parseAvatar(undefined)).toEqual({ image: null })
    expect(parseAvatar({ image: IMG })).toEqual({ image: IMG })
  })
  it('fingerprints differ per picture and are empty without one', () => {
    expect(imageFingerprint(null)).toBe('')
    expect(imageFingerprint(IMG)).not.toBe(imageFingerprint(IMG2))
    expect(imageFingerprint(IMG)).toBe(imageFingerprint(IMG))
  })
})

describe('cropping', () => {
  const wide = { width: 4000, height: 2000 }
  const view = 256
  it('at zoom 1 shows the centered square of the photo', () => {
    const r = sourceRect({ zoom: 1, x: 0, y: 0 }, wide, view)
    expect(r.size).toBeCloseTo(2000); expect(r.sx).toBeCloseTo(1000); expect(r.sy).toBeCloseTo(0)
  })
  it('never lets the photo leave an empty strip: panning is clamped to the photo', () => {
    const c = clampCrop({ zoom: 1, x: 9999, y: 9999 }, wide, view)
    expect(c.y).toBe(0) // the short side already just fits
    expect(c.x).toBeCloseTo((wide.width * coverScale(wide, view) - view) / 2)
    const r = sourceRect({ zoom: 1, x: 9999, y: 0 }, wide, view)
    expect(r.sx).toBeCloseTo(0)
    expect(r.sx + r.size).toBeLessThanOrEqual(wide.width + 1e-6)
  })
  it('zooming in shrinks the cropped area; the zoom is limited', () => {
    expect(sourceRect({ zoom: 2, x: 0, y: 0 }, wide, view).size).toBeCloseTo(1000)
    expect(clampCrop({ zoom: 99, x: 0, y: 0 }, wide, view).zoom).toBe(MAX_ZOOM)
    expect(clampCrop({ zoom: 0.2, x: 0, y: 0 }, wide, view).zoom).toBe(1)
  })
  it('zooming around a point keeps that point of the photo in place', () => {
    const img = { width: 3000, height: 3000 }
    const before = { zoom: 1.5, x: 20, y: -10 }
    const px = 60, py = 40
    const photoPoint = (c: typeof before) => { const s = coverScale(img, view) * c.zoom; return [(px - c.x) / s, (py - c.y) / s] }
    const after = zoomAround(before, 2.5, px, py, img, view)
    expect(after.zoom).toBe(2.5)
    expect(photoPoint(after)[0]).toBeCloseTo(photoPoint(before)[0], 3)
    expect(photoPoint(after)[1]).toBeCloseTo(photoPoint(before)[1], 3)
  })
  it('survives NaN input with a centered crop', () => {
    expect(clampCrop({ zoom: NaN, x: NaN, y: NaN }, wide, view)).toEqual({ zoom: 1, x: 0, y: 0 })
  })
})

describe('picture on the server and for the travel partner', () => {
  async function account(email: string) { newDevice(); await signInOrUp(email, 'pw'); return useSettingsStore() }

  it('is sent to the server once, again when it changes, and removed when the photo is removed', async () => {
    const s = await account('a@x.de')
    const id = cloud.users[0].id
    s.state.profile.avatar = { image: IMG }; await nextTick()
    await syncOnce()
    expect(cloud.pictures.get(id)).toBe(IMG)
    const calls = () => cloud.log.filter((l) => l.path.endsWith('set_my_picture')).length
    expect(calls()).toBe(1)
    await syncOnce(); expect(calls()).toBe(1) // unchanged: not sent again
    s.state.profile.avatar = { image: IMG2 }; await nextTick(); await syncOnce()
    expect(cloud.pictures.get(id)).toBe(IMG2)
    s.state.profile.avatar = { image: null }; await nextTick(); await syncOnce()
    expect(cloud.pictures.has(id)).toBe(false)
  })

  it('does not count as sent when the server request fails, and retries next round', async () => {
    const s = await account('a@x.de')
    s.state.profile.avatar = { image: IMG }; await nextTick()
    const real = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('set_my_picture')) return new Response('{}', { status: 500 })
      return real(input, init)
    }))
    await syncOnce()
    expect(cloud.pictures.size).toBe(0)
    expect(s.state.sync.picturePushed ?? '').toBe('')
    vi.stubGlobal('fetch', real)
    await syncOnce()
    expect(cloud.pictures.get(cloud.users[0].id)).toBe(IMG)
  })

  it('the travel partner gets the picture with the next sync, and loses it when it is removed', async () => {
    const a = await account('a@x.de')
    a.state.profile.displayName = 'Ann'; a.state.profile.avatar = { image: IMG }; await nextTick()
    await syncOnce()
    const b = await account('b@x.de')
    cloud.partners.set(cloud.users[0].id, cloud.users[1].id); cloud.partners.set(cloud.users[1].id, cloud.users[0].id)
    await syncOnce()
    expect(b.state.partner).toEqual({ name: 'Ann', avatar: IMG })
    cloud.pictures.delete(cloud.users[0].id)
    await syncOnce()
    expect(b.state.partner?.avatar).toBeNull()
  })

  it('ignores a partner picture that is not a plain image', async () => {
    const b = await account('b@x.de'); await account('a@x.de')
    void b
    newDevice(); const s2 = await account('c@x.de')
    cloud.partners.set(cloud.users[2].id, cloud.users[0].id)
    cloud.pictures.set(cloud.users[0].id, 'https://evil.test/track.png')
    await syncOnce()
    expect(s2.state.partner?.avatar).toBeNull()
  })

  it('is sent again for the next account that signs in on the same device', async () => {
    const s = await account('a@x.de')
    s.state.profile.avatar = { image: IMG }; await nextTick()
    await syncOnce()
    expect(cloud.pictures.get(cloud.users[0].id)).toBe(IMG)
    s.detachFromAccount() // sign out keeps the values but forgets what was sent
    await signInOrUp('b@x.de', 'pw')
    await syncOnce()
    expect(cloud.pictures.get(cloud.users[1].id)).toBe(IMG)
  })

  it('a picture set on one device shows on the other device of the same account', async () => {
    const a = await account('a@x.de')
    a.state.profile.avatar = { image: IMG }; await nextTick()
    await syncOnce()
    const session = localStorage.getItem('travelogue-v2-session') ?? ''
    newDevice(session)
    const second = useSettingsStore()
    await syncOnce()
    expect(second.state.profile.avatar).toEqual({ image: IMG })
    expect(JSON.parse(localStorage.getItem('travelogue-v2-settings') ?? '{}').profile.avatar).toEqual({ image: IMG }) // saved on that device too
  })
})
