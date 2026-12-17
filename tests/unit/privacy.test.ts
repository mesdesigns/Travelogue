import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useTripsStore } from '@/stores/trips'
import { buildBackup, pickPrefs, serializeBackup } from '@/utils/backup'
import { listStoredFiles, previewStored } from '@/utils/storedFiles'

// What may leave this device (a backup file, the synced copy) must not carry the sign-in: no address, server, partner or token.
describe('sign-in details stay out of exports and the synced copy', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
  const SECRETS = ['me@secret-mail.test', 'https://abcdefghijklmnopqrst.example.test', 'tok-super-secret', 'ref-super-secret', 'Partner Person']

  async function signedIn() {
    const s = useSettingsStore(); const t = useTripsStore()
    s.state.account = { name: SECRETS[0], server: SECRETS[1] }
    s.state.partner = { name: SECRETS[4] }
    s.state.profile.displayName = 'Dana'
    localStorage.setItem('travelogue-v2-session', JSON.stringify({ access_token: SECRETS[2], refresh_token: SECRETS[3], expires_at: 1, user_id: 'u1', email: SECRETS[0] }))
    t.addTrip({ destination: 'Rome', start: '2027-01-01', end: '2027-01-02', colorIndex: 0 })
    await nextTick()
    return { s, t }
  }

  it('a backup file has none of it', async () => {
    const { s, t } = await signedIn()
    const text = serializeBackup(buildBackup(t.trips, pickPrefs(s.state), new Date(), t.pool))
    for (const secret of SECRETS) expect(text).not.toContain(secret)
    expect(text).toContain('Dana') // the name the person chose is theirs to export
  })
  it('the copy sent to the server has none of it', async () => {
    const { s, t } = await signedIn()
    const text = JSON.stringify({ ...t.snapshot(), settings: s.synced() })
    for (const secret of SECRETS) expect(text).not.toContain(secret)
  })
  it('the stored-files screen hides the tokens of the session', async () => {
    await signedIn()
    const session = listStoredFiles().find((f) => f.kind === 'session')!
    const shown = previewStored(localStorage.getItem(session.key)!, undefined, session.key).text
    expect(shown).not.toContain(SECRETS[2]); expect(shown).not.toContain(SECRETS[3])
  })
})
