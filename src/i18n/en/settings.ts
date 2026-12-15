// Settings strings. Texts follow the Figma frames; the few that Figma does not show are marked "extra".
export default {
  title: 'Settings',
  keepHolding: 'Keep holding…',
  holdHint: 'Press and hold the red button until it fills.',
  on: 'On', off: 'Off',

  profile: {
    username: 'Username', usernamePlaceholder: 'Username', server: 'Server',
    notConnected: 'Not connected', // extra
    connected: 'Connected', // extra
  },
  sections: { trips: 'Trips', app: 'App', data: 'Data', support: 'Support' },
  menu: {
    partner: 'Travel partner', trips: 'Manage trips', accessibility: 'Accessibility', region: 'Region & units',
    reminders: 'Reminders', sync: 'Sync & backup', privacy: 'Privacy & Data', help: 'Help', about: 'About',
  },

  accessibility: {
    title: 'Accessibility', textSize: 'Text size', small: 'Small', default: 'Default', large: 'Large', largest: 'Largest',
    preview: 'Preview', previewText: 'Activities, notes and booklets use this size.',
    textNote: 'Text follows your device’s text size too. This setting adds to it.',
    motion: 'Motion', reduceMotion: 'Reduce motion',
    reduceMotionDesc: 'Turns off swipe, stamp and page animations. Off follows your device setting.',
  },

  region: {
    title: 'Region & units', languageRegion: 'Language & region', language: 'Language', currency: 'Currency',
    timeDates: 'Time & dates', hour24: '24-hour time', hour24Desc: 'Shows 18:00 instead of 6:00 PM.',
    units: 'Units', // extra: Figma has the radio groups as components but no frame
    distance: 'Distance', temperature: 'Temperature', weekStart: 'Week starts on',
  },
  language: {
    title: 'Language', system: 'System default', en: 'English', de: 'Deutsch', fr: 'Français', ja: '日本語',
    note: 'System default follows your device language.',
  },
  currency: {
    title: 'Currency', trip: 'Match the trip destination', perTrip: 'Per trip',
    EUR: 'Euro (EUR)', USD: 'US dollar (USD)', GBP: 'British pound (GBP)', CHF: 'Swiss franc (CHF)', JPY: 'Japanese yen (JPY)',
    note: 'New trips start with this currency.',
  },
  distance: { km: 'Kilometres', mi: 'Miles' },
  temperature: { c: 'Celsius', f: 'Fahrenheit' },
  weekStart: { monday: 'Monday', sunday: 'Sunday', saturday: 'Saturday' },

  trips: {
    title: 'Manage trips', archived: 'Archived trips', restore: 'Restore', restoreLabel: 'Restore {name}',
    deleteLabel: 'Hold to delete {name} for good', deleteNote: 'Hold the bin to delete a trip for good.',
    empty: 'No archived trips yet. Trips you archive show up here, ready to restore.',
    restored: '{name} restored', deleted: '{name} deleted', holdKeyboard: 'Hold the Space key to delete',
    noName: 'Untitled trip', // extra
  },

  reminders: {
    title: 'Reminders', notifications: 'Notifications', master: 'Reminders', masterDesc: 'Allow Travelogue to send reminders.',
    masterOffNote: 'Turn on reminders to choose what you hear about and when.',
    about: 'Remind me about', dailyStamp: 'Daily stamp reminder', dailyStampDesc: 'A nudge to stamp what you did today.',
    tripCountdown: 'Trip countdown', tripCountdownDesc: 'Counts down the days before a trip starts.',
    endOfDay: 'End of day wrap-up', endOfDayDesc: 'A short look back at the day’s stamps.',
    partner: 'Partner notifications', partnerDesc: 'When your travel partner changes the plan.',
    times: 'Times', stampTime: 'Stamp reminder', endOfDayTime: 'End of day wrap-up',
    timesNote: 'Reminders respect your device’s notification settings.',
  },

  sync: {
    title: 'Sync & backup', connected: 'Connected', offline: 'Not connected', syncing: 'Syncing…',
    lastSynced: 'Last synced {when}', neverSynced: 'Not synced yet', justNow: 'just now',
    offlineDesc: 'Changes stay on this device until you reconnect.',
    syncNow: 'Sync now', reconnect: 'Reconnect', backUp: 'Back up',
    syncFailed: 'Couldn’t reach the server. Your changes are safe on this device.', synced: 'Synced',
    sync: 'Sync', auto: 'Sync automatically', autoDesc: 'Sends your changes as soon as you’re online.',
    wifiOnly: 'Wi-Fi only', wifiOnlyDesc: 'Waits for Wi-Fi to save mobile data.',
    backup: 'Backup', autoBackup: 'Automatic backups', autoBackupDesc: 'Keeps a copy of your trips on this device once a week.',
    restore: 'Restore from a backup',
    backupNote: 'A backup is a file with all your trips. You can open it on another phone.',
  },

  privacy: {
    title: 'Privacy & Data', stored: 'Stored on this device',
    storedNote: 'Trips, stamps and sticker photos. Everything stays on this device until you remove it.',
    yourData: 'Your data', export: 'Export data', import: 'Import data',
    remove: 'Remove data', wipe: 'Wipe all trips', deleteAccount: 'Delete account',
    removeNote: 'Wiping removes every trip and booklet from this device. Your travel partner keeps theirs.',
    wiped: 'All trips wiped',
    exported: 'Backup saved', exportShared: 'Backup shared', exportFailed: 'Couldn’t create the backup file.',
    imported: 'Imported {count} trip | Imported {count} trips',
    importErrors: {
      empty: 'That file is empty.',
      'too-large': 'That file is too large to import.',
      json: 'That file isn’t a Travelogue backup. It couldn’t be read as data.',
      shape: 'That file isn’t a valid Travelogue backup, so nothing was changed.',
      version: 'That backup was made by a newer version of Travelogue. Update the app and try again.',
      storage: 'There isn’t enough space on this device to import that. Nothing was changed.',
      read: 'That file couldn’t be opened.',
    },
    importDialog: 'Import data',
    importConfirm: 'This backup has {count} trip. Importing replaces the trips on this device with it. | This backup has {count} trips. Importing replaces the trips on this device with them.',
    importSafety: 'Your current trips are kept as a safety copy on this device first.',
    importAction: 'Replace my trips',
  },
  wipe: {
    title: 'Wipe all trips',
    callout: 'This removes every trip and booklet from this device. Your travel partner keeps theirs. You can undo it right after.',
    exportFirst: 'Export a backup first', hold: 'Hold to wipe all trips',
  },
  delete: {
    title: 'Delete account',
    callout: 'This permanently deletes your account and the trips synced to it. It can’t be undone.',
    exportFirst: 'Export a backup first', hold: 'Hold to delete account',
    failed: 'Couldn’t reach the server, so your account was not deleted.',
  },

  partner: {
    title: 'Travel partner', joined: 'Joined', waiting: 'Waiting for your partner', notJoined: 'Not joined yet',
    none: 'No travel partner yet', noneDesc: 'Invite someone to plan trips together.', // extra
    unlink: 'Hold to unlink partner',
    unlinkNote: 'Unlinking stops sharing changes. Trips you both have stay on each device.',
    unlinked: 'Partner unlinked', unlinkFailed: 'Couldn’t reach the server, so your partner was not unlinked.',
    inviteTitle: 'Invite link',
    inviteDesc: 'Works once and needs sign-in. Not needed once your partner has joined.',
    copyLink: 'Copy link', createLink: 'Create invite link', shareLink: 'Share link', copied: 'Link copied',
    copyFailed: 'Couldn’t copy automatically. Select the link and copy it.', inviteFailed: 'Couldn’t create an invite link right now.',
    linkLabel: 'Invite link',
  },

  help: {
    title: 'Help', tour: 'Quick tour', showTour: 'Show the quick tour', how: 'How it works',
    trips: 'Trips', tripsText: 'Add a trip with a destination and dates. Each trip gets its own colour and three-letter code, and you plan its days in the Planner.',
    pool: 'The pool', poolText: 'The pool holds ideas that are not on a day yet. Drag an idea onto a day, or pick a day for it, to turn it into a plan.',
    stamps: 'Stamps', stampsText: 'When you have done something, stamp it. Stamped activities collect in the Stamps tab as your journal of the trip.',
    booklets: 'Booklets', bookletsText: 'When a trip is over you can conclude it into a booklet. Concluding is deliberate: you confirm it, so it can’t happen by accident. Booklets are kept under Manage trips.',
    together: 'Travel together', togetherText: 'Link a travel partner under Settings, Travel partner, to share a trip’s plan between your two phones.',
  },

  about: {
    title: 'About', version: 'Version', designed: 'Designed and tested by', icons: 'Icons used', iconsValue: 'Phosphor',
    designedText: 'Travelogue is designed and tested by the people who make it.', // extra
    iconsText: 'Icons are from Phosphor Icons, used under the MIT licence.', // extra
    wordmark: 'Travelogue',
  },
}
