import { useI18n } from 'vue-i18n'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { usePhotosStore } from '@/stores/photos'
import { backupFileName, buildBackup, deliverBackup, importBackup, parseBackup, pickPrefs, serializeBackup } from '@/utils/backup'
import type { BackupError, BackupFile } from '@/utils/backup'

/** Export / import actions shared by Privacy & data, Sync & backup and the wipe/delete screens. */
export function useBackup() {
  const { t } = useI18n()
  const trips = useTripsStore()
  const settings = useSettingsStore()
  const toast = useToastStore()
  const photos = usePhotosStore()
  void photos.load()

  /** Call directly from a click handler: iOS Safari only allows share/download as the immediate result of a tap. */
  function exportData() {
    if (!photos.loaded) { // a file without the photos would look complete and not be
      void photos.load()
      toast.show(t(photos.loadFailed ? 'settings.privacy.exportFailed' : 'settings.privacy.photosLoading'))
      return
    }
    try {
      const json = serializeBackup(buildBackup(trips.trips, pickPrefs(settings.state), new Date(), trips.pool, photos.live()))
      const result = deliverBackup(json, backupFileName())
      Promise.resolve(result).then(
        (r) => { if (r === 'shared') toast.show(t('settings.privacy.exportShared')); else if (r === 'downloaded') toast.show(t('settings.privacy.exported')) },
        () => toast.show(t('settings.privacy.exportFailed')),
      )
    } catch {
      toast.show(t('settings.privacy.exportFailed'))
    }
  }

  const errorText = (e: BackupError | 'read') => t(`settings.privacy.importErrors.${e}`)

  /** Reads and validates a chosen file without changing anything. */
  async function inspect(file: File): Promise<{ ok: true; text: string; data: BackupFile } | { ok: false; message: string }> {
    let text: string
    try { text = await file.text() } catch { return { ok: false, message: errorText('read') } }
    const res = parseBackup(text)
    return res.ok ? { ok: true, text, data: res.data } : { ok: false, message: errorText(res.error) }
  }

  /** Writes the import (safety copy first) and then updates the live stores. */
  function applyImport(text: string): { ok: true; count: number } | { ok: false; message: string } {
    const res = importBackup(text, localStorage)
    if (!res.ok) return { ok: false, message: errorText(res.error) }
    trips.replaceAll(res.data.trips, res.data.pool)
    const { reminders, ...rest } = res.data.prefs
    Object.assign(settings.state, rest)
    if (reminders) settings.state.reminders = { ...settings.state.reminders, ...reminders }
    if (res.data.photos) void photos.restore(res.data.photos).then((ok) => { if (!ok) toast.show(t('settings.privacy.photosNotImported'), { duration: 8000 }) })
    return { ok: true, count: res.data.trips.length }
  }

  return { exportData, inspect, applyImport }
}
