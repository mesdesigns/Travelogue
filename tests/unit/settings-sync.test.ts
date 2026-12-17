import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@/services/config', () => ({ cloud: { url: 'https://x.test', anonKey: 'anon', enabled: true } }))
import { syncOnce } from '@/services/sync'
import { signInOrUp } from '@/services/supabase'
import { useSettingsStore } from '@/stores/settings'
import { useTripsStore } from '@/stores/trips'
import { mergeSynced, parseSynced, sanitizeSynced } from '@/utils/syncSettings'
import { currentSession, installFakeCloud, newDevice, type FakeCloud } from '../helpers/fakeCloud'

let cloud: FakeCloud
beforeEach(() => { cloud = installFakeCloud() })
const tick = (ms = 4) => new Promise((r) => setTimeout(r, ms))

describe('merging settings', () => {
  it('keeps the newer change of every setting separately', () => {
    const phone = { values: { textSize: 'large', reduceMotion: true }, stamps: { textSize: 100, reduceMotion: 50 } }
    const tablet = { values: { textSize: 'small', avatar: { glyph: 'camera', color: '#be123c' } }, stamps: { textSize: 90, avatar: 200 } }
    const m = mergeSynced(phone, tablet)
    expect(m.values).toEqual({ textSize: 'large', reduceMotion: true, avatar: { glyph: 'camera', color: '#be123c' } })
  })
  it('a setting that was never changed on this device does not beat the other device', () => {
    expect(mergeSynced({ values: {}, stamps: {} }, { values: { wheelSort: 'color' }, stamps: { wheelSort: 5 } }).values.wheelSort).toBe('color')
  })
  it('ignores unknown settings and values that are not valid (a corrupt or newer server copy)', () => {
    const p = parseSynced({ values: { textSize: 'huge', language: 'de', hack: 1, displayName: '  A\u0000\n b  ', customColors: ['#ABC', 'nope', '#aabbcc'] }, stamps: { textSize: 1, language: 2, hack: 3, displayName: 4, customColors: 5 } })
    expect(p.values).toEqual({ language: 'de', displayName: 'A b', customColors: ['#aabbcc'] })
    expect(sanitizeSynced('displayName', 'x'.repeat(100))).toHaveLength(40)
  })
})

describe('the settings store', () => {
  beforeEach(() => { localStorage.clear(); newDevice() })
  it('stamps what changed here and nothing else', async () => {
    const s = useSettingsStore()
    expect(s.synced().stamps).toEqual({})
    s.state.textSize = 'large'
    s.state.profile.displayName = 'Dana'
    await nextTick()
    expect(Object.keys(s.synced().stamps).sort()).toEqual(['displayName', 'textSize'])
  })
  it('taking over synced settings is not a local change (no new time, nothing echoed back)', async () => {
    const s = useSettingsStore()
    s.applySynced({ values: { textSize: 'largest', avatar: { glyph: 'tent', color: '#2a4d8f' } }, stamps: { textSize: 123, avatar: 456 } })
    await nextTick()
    expect(s.state.textSize).toBe('largest')
    expect(s.state.profile.avatar).toEqual({ glyph: 'tent', color: '#2a4d8f' })
    expect(s.synced().stamps).toEqual({ textSize: 123, avatar: 456 })
  })
  it('keeps the name people typed before profiles existed, but never the sign-in address', () => {
    newDevice(); localStorage.setItem('travelogue-v2-settings', JSON.stringify({ account: { name: 'David', server: 'x' } }))
    expect(useSettingsStore().state.profile.displayName).toBe('David')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ account: { name: 'me@x.de', server: 'x' } }))
    setActivePinia(createPinia())
    expect(useSettingsStore().state.profile.displayName).toBe('')
  })
  it('a reset carries no change times, so it cannot overwrite another account', async () => {
    const s = useSettingsStore()
    s.state.textSize = 'large'; await nextTick()
    s.reset(); await nextTick()
    expect(s.synced().stamps).toEqual({})
  })
})

describe('settings travel between devices', () => {
  async function phone() { newDevice(); await signInOrUp('me@x.de', 'pw'); return { s: useSettingsStore(), t: useTripsStore() } }
  async function tablet(session: string) { newDevice(session); return { s: useSettingsStore(), t: useTripsStore() } }

  it('name, picture, text size, motion, sort and colours reach the second device', async () => {
    const a = await phone()
    a.s.state.profile.displayName = 'Dana'
    a.s.state.profile.avatar = { glyph: 'camera', color: '#2a4d8f' }
    a.s.state.textSize = 'large'
    a.s.state.reduceMotion = true
    a.s.state.wheelSort = 'color'
    a.s.rememberColor('#12ab34')
    a.s.state.reminders.endOfDay = true
    await nextTick()
    await syncOnce()
    const b = await tablet(currentSession())
    await syncOnce()
    expect(b.s.state.profile).toEqual({ displayName: 'Dana', avatar: { glyph: 'camera', color: '#2a4d8f' } })
    expect([b.s.state.textSize, b.s.state.reduceMotion, b.s.state.wheelSort]).toEqual(['large', true, 'color'])
    expect(b.s.state.customColors).toEqual(['#12ab34'])
    expect(b.s.state.reminders.endOfDay).toBe(true)
  })

  it('changes on two devices in different settings both survive; on the same setting the later one wins', async () => {
    const a = await phone()
    a.s.state.textSize = 'large'; a.s.state.language = 'de'; await nextTick()
    await syncOnce()
    const session = currentSession()
    const b = await tablet(session)
    await syncOnce()
    await tick()
    b.s.state.profile.displayName = 'Tablet Dana'; b.s.state.language = 'fr'; await nextTick()
    await syncOnce()
    await tick()
    const a2 = await tablet(session) // the phone again (its storage is what it was before: it only has what the server gave it)
    a2.s.state.textSize = 'small'; await nextTick() // the phone changes a different setting while the tablet's changes are on the server
    await syncOnce()
    expect(a2.s.state.profile.displayName).toBe('Tablet Dana')
    expect(a2.s.state.language).toBe('fr')
    expect(a2.s.state.textSize).toBe('small')
    const server = (cloud.rows.values().next().value as { data: { settings: { values: Record<string, unknown> } } }).data.settings.values
    expect(server).toMatchObject({ displayName: 'Tablet Dana', language: 'fr', textSize: 'small' })
  })

  it('does not sync per-device state: the account, the server, onboarding and the sync switches stay put', async () => {
    const a = await phone()
    a.s.state.account = { name: 'me@x.de', server: 'https://x.test' }; a.s.state.onboarded = true; a.s.state.sync.wifiOnly = true; a.s.state.textSize = 'large'
    await nextTick(); await syncOnce()
    const keys = Object.keys((cloud.rows.values().next().value as { data: { settings: { values: object } } }).data.settings.values)
    expect(keys).toEqual(['textSize'])
    const b = await tablet(currentSession()); await syncOnce()
    expect([b.s.state.account, b.s.state.onboarded, b.s.state.sync.wifiOnly]).toEqual([null, false, false])
  })

  it('sends the display name to the account so a partner never sees an email address', async () => {
    const a = await phone()
    a.s.state.profile.displayName = 'Dana'; await nextTick()
    await syncOnce()
    expect(cloud.users[0].meta).toEqual({ display_name: 'Dana' })
    expect(a.s.state.sync.namePushed).toBe('Dana')
  })
})
