// Settings strings. Texts follow the Figma frames; the few that Figma does not show are marked "extra".
export default {
  title: 'You',
  comingSoon: 'Coming soon',
  keepHolding: 'Keep holding…',
  holdHint: 'Press and hold the red button until it fills.',
  on: 'On', off: 'Off',

  profile: {
    username: 'Username', usernamePlaceholder: 'Username', server: 'Server',
    notConnected: 'Not connected', // extra
    notBackedUpTitle: 'Nothing here is backed up',
    notBackedUpBody: 'Your trips live only on this device and are lost if you clear the app’s data or uninstall it. Signing up to keep them safe is coming soon.',
    notBackedUpAction: 'Export your data',
    connected: 'Connected', // extra
    changePicture: 'Change profile picture', pictureTitle: 'Profile picture', glyph: 'Picture', color: 'Color', colorN: 'Color {n}', done: 'Done',
    nameHint: 'Your name and picture follow you to your other devices.',
    placeholderNote: 'Placeholder animals: the final drawings are still to come.',
    serverLabel: 'Server {server}',
    glyphs: {
      paw: 'Paw print', dog: 'Dog', cat: 'Cat', fox: 'Fox', wolf: 'Wolf', bear: 'Bear', rabbit: 'Rabbit', owl: 'Owl', bird: 'Bird', fish: 'Fish', horse: 'Horse', butterfly: 'Butterfly',
    },
  },
  sections: { trips: 'Trips', app: 'App', data: 'Data', support: 'Support' },
  menu: {
    partner: 'Travel partner', trips: 'Manage trips', accessibility: 'Accessibility', layout: 'Layout', region: 'Language',
    reminders: 'Reminders', sync: 'Sync & backup', privacy: 'Privacy & data', help: 'Help', whatsNew: 'What’s new', about: 'About',
  },

  accessibility: {
    title: 'Accessibility', textSize: 'Text size', small: 'Small', default: 'Default', large: 'Large', largest: 'Largest',
    preview: 'Preview', previewText: 'Activities, notes and booklets use this size.',
    textNote: 'Text follows your device’s text size too. This setting adds to it.',
    motion: 'Motion', reduceMotion: 'Reduce motion',
    reduceMotionDesc: 'Turns off swipe, stamp and page animations. Off follows your device setting.',
  },

  layout: {
    title: 'Layout', section: 'Layout mode', auto: 'Auto', mobile: 'Mobile', tablet: 'Tablet', desktop: 'Desktop',
    autoDesc: 'Picks the layout that fits this screen: {detected} right now.',
    mobileDesc: 'One column with the navigation dock at the bottom.',
    tabletDesc: 'A roomier single column for medium screens.',
    desktopDesc: 'Sidebar with all your trips, tabs at the top and two panes.',
    note: 'This is saved on this device only. Auto follows the size and kind of screen.',
  },

  language: {
    title: 'Language', system: 'System default', en: 'English', de: 'Deutsch', fr: 'Français', ja: '日本語',
    note: 'System default follows your device language.',
  },
  distance: { km: 'Kilometers', mi: 'Miles' },
  temperature: { c: 'Celsius', f: 'Fahrenheit' },

  trips: {
    title: 'Manage trips', archived: 'Concluded trips', restore: 'Restore', restoreLabel: 'Restore {name} as a live trip', view: 'View', viewLabel: 'View the {name} booklet, read only',
    deleteLabel: 'Hold to delete {name} for good', deleteNote: 'Hold the bin to delete a trip for good.',
    empty: 'No concluded trips yet. Trips you conclude show up here, ready to restore.',
    restored: '{name} restored', deleted: '{name} deleted', holdKeyboard: 'Hold the Space key to delete',
    noName: 'Untitled trip', // extra
  },

  pool: {
    title: 'Idea drawer',
    note: 'Color means the same place. Activities you skipped and ideas you never planned wait here, and the idea drawer of your next trip in the same color starts with them.',
    empty: 'Nothing is waiting. When you conclude a trip, skipped activities and unplanned ideas wait here for the idea drawer of your next trip in that color.',
    group: '1 idea waiting | {n} ideas waiting', from: 'from {name}',
    clear: 'Delete all', clearedColor: '1 idea deleted | {n} ideas deleted',
    removed: '“{title}” deleted', removeLabel: 'Delete “{title}” from the idea drawer',
  },

  reminders: {
    title: 'Reminders', notifications: 'Notifications', master: 'Reminders', masterDesc: 'Allow Travelogue to send reminders.',
    masterOffNote: 'Turn on reminders to choose what you hear about and when.',
    about: 'Remind me about', dailyStamp: 'Daily stamp reminder', dailyStampDesc: 'A nudge to stamp what you did today.',
    tripCountdown: 'Trip countdown', tripCountdownDesc: 'Counts down the days before a trip starts.',
    endOfDay: 'End of day wrap-up', endOfDayDesc: 'A short look back at the day’s stamps.',
    partner: 'Partner notifications', partnerDesc: 'When your travel partner changes the plan.',
    times: 'Times', stampTime: 'Stamp reminder', endOfDayTime: 'End of day wrap-up',
    timesNote: 'Reminders respect your device’s notification settings.', timeLabel: '{name}, {time}',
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

  map: {
    title: 'Travel map', beta: 'Beta', betaNote: 'Beta: dots are placed from the destination name and may be off.',
    empty: 'Conclude a trip and its booklet shows up here as a dot.',
    dotLabel: '{destination}, {dates}. Opens the booklet.',
    cluster: '{n} booklets close together',
    clusterTitle: 'Booklets here',
    unplaced: '1 booklet isn’t on the map yet | {n} booklets aren’t on the map yet',
    place: 'Place on map', adjust: 'Adjust dots',
    sheetTitle: 'Place on the map',
    pick: 'Booklet', mapLabel: 'World map. Tap to place the dot, or use the arrow keys.',
    lat: 'Latitude', lon: 'Longitude',
    save: 'Save place', saved: '{name} placed on the map', auto: 'Use automatic place', autoDone: '{name} goes back to its automatic place',
    notFound: 'Not found by name yet. Tap the map where it is.', current: 'On the map', manual: 'Placed by you',
    close: 'Close',
  },

  cloud: {
    title: 'Cloud data', menu: 'Cloud data',
    intro: 'This is what your account keeps on the server so your other devices can pick it up. Only you can read it.',
    account: 'Account', signedInAs: 'Signed in as', server: 'Server', displayName: 'Name on your account', notSet: 'Not set',
    copy: 'Cloud copy', loading: 'Checking the server…', empty: 'Nothing is stored on the server yet. Sync to upload what is on this device.',
    trips: 'Trips', booklets: 'Booklets', pool: 'Waiting ideas', settings: 'Settings', shared: 'Shared trips',
    size: 'Space used', sizeOf: '{used} of {limit}', updated: 'Last changed', revision: 'Saved {n} times',
    refresh: 'Refresh', refreshing: 'Refreshing…',
    failed: 'Couldn’t reach the server. What is on this device is safe.',
    manage: 'Manage',
    syncNow: 'Sync now', synced: 'Synced',
    download: 'Get a copy of the cloud data', downloadDesc: 'Reads the server’s copy so you can save it as a file.',
    downloadReady: 'Save cloud copy', downloadReadyDesc: 'Ready: {trips} trips. Tap to save the file.',
    downloadFailed: 'Couldn’t fetch the cloud copy.',
    deleteCopy: 'Delete the cloud copy', deleteCopyDesc: 'Removes the server’s copy. Your trips stay on your devices and your account stays.',
    deleteTitle: 'Delete the cloud copy?',
    deleteBody: 'The copy on the server is deleted. Automatic sync is switched off so it isn’t uploaded again by accident. Your devices keep their data; sync again any time to upload it.',
    deleteAction: 'Delete cloud copy', deleted: 'Cloud copy deleted. Automatic sync is off.', deleteFailed: 'Couldn’t delete the cloud copy. Nothing was changed.',
    signOutAll: 'Sign out on all devices', signOutAllDesc: 'Ends every session of your account, this device included. Nothing is deleted.',
    signOutAllTitle: 'Sign out everywhere?', signOutAllBody: 'You will be signed out on every device, including this one. Trips stay on each device.',
    signOutAllAction: 'Sign out everywhere', signedOutAll: 'Signed out on all devices.', signOutAllFailed: 'Couldn’t sign out the other devices. You are still signed in here.',
    status: 'Sync status', lastSync: 'Last successful sync', never: 'Not synced yet',
    err: { unreachable: 'The last attempt couldn’t reach the server.', credentials: 'This device was signed out. Sign in again to keep syncing.', conflict: 'Another device was writing at the same time. It will retry.', unknown: 'The last attempt failed.' },
    signInAgain: 'Sign in again',
    whatSyncs: 'What follows you', whatSyncsBody: 'Trips, booklets, the idea drawer, your name and picture, and your settings (text size, motion, language, units, trip order, saved colors, reminders).',
    stays: 'What stays on each device', staysBody: 'Which trip is open, the automatic sync and Wi-Fi switches, and the sign-in itself.',
  },

  files: {
    title: 'Stored files', open: 'View stored files',
    note: 'This is everything Travelogue keeps on this device. It is only shown here: nothing can be changed and nothing is sent anywhere. Photos are hidden to keep it readable.',
    empty: 'Nothing is stored on this device yet.',
    kind: { trips: 'Trips and booklets', settings: 'Settings', session: 'Session', beforeImport: 'Copy from before your last import', other: 'Other data' },
    trips: '{n} trip | {n} trips', contents: 'Contents of {name}',
    truncated: 'Showing the first {shown} of {total} characters. Use Export data for the whole file.',
  },
  privacy: {
    title: 'Privacy & data', stored: 'Stored on this device',
    storedNote: 'Trips, stamps and sticker photos. Everything stays on this device until you remove it.',
    yourData: 'Your data', export: 'Export data', import: 'Import data',
    account: 'Account', signOut: 'Sign out', signedOut: 'Signed out. Your trips stay on this device.',
    signOutNote: 'Signing out keeps your trips on this device and in your account.',
    remove: 'Remove data', wipe: 'Wipe all trips', deleteAccount: 'Delete account',
    removeNote: 'Wiping removes every trip and booklet from this device.',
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
  typeToConfirm: 'To confirm, type “{word}”',
  wipe: {
    title: 'Wipe all trips',
    callout: 'This removes every trip and booklet from this device. You can undo it right after.',
    exportFirst: 'Export a backup first', hold: 'Hold to wipe all trips', word: 'wipe',
    confirmTitle: 'Wipe all trips?', confirmBody: 'Every trip and booklet on this device will be removed. You can undo it right after.', confirmAction: 'Wipe all trips',
  },
  delete: {
    title: 'Delete account',
    callout: 'This permanently deletes your account and the trips synced to it. It can’t be undone.',
    exportFirst: 'Export a backup first', hold: 'Hold to delete account', word: 'delete',
    confirmTitle: 'Delete your account?', confirmBody: 'Your account and the trips synced to it will be permanently deleted. This can’t be undone.', confirmAction: 'Delete account',
    failed: 'Couldn’t reach the server, so your account was not deleted.',
  },

  partner: {
    title: 'Travel partner', joined: 'Joined', waiting: 'Waiting for your partner', notJoined: 'Not joined yet',
    none: 'No travel partner yet', noneDesc: 'Invite someone to plan trips together.', // extra
    unlink: 'Hold to unlink partner',
    shareHint: 'Linking doesn’t share your trips yet. To share one, open the trip, choose Edit and turn on “Share with travel partner”. Do this for each trip you want to share.',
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
    trips: 'Trips', tripsText: 'Add a trip with a destination and dates. Each trip gets its own color and three-letter code, and you plan its days in the Planner. Mix your own color and it is saved as a swatch for next time.',
    pool: 'The idea drawer', poolText: 'The idea drawer holds ideas that are not on a day yet. Drag an idea onto a day, or pick a day for it, to turn it into a plan. To go back, drag a planned activity onto the ideas tray, or use “Move back to ideas” when editing it (not possible once it is stamped).',
    stamps: 'Stamps', stampsText: 'When you have done something, stamp it. Stamped activities collect in the Stamps tab as your journal of the trip.',
    shortcuts: 'Shortcuts', shortcutsText: 'Hold the tab you are on in the bottom bar and swipe up (or press Up while it has focus): on Today you add an activity, on Planner you open the idea drawer, on Stamps you conclude the trip. Swipe left or right to switch tabs. The bar hides while the keyboard or a drawer is open.',
    todos: 'To-dos', todosText: 'To-dos stay on your device by default. Switch on “Share to-dos” in a trip to sync them with your travel partner.',
    sync: 'Sync and partners', syncText: 'Sign in under Sync & backup to keep your trips, profile and settings on all your devices. Invite a travel partner from Settings to share trips with them. Without signing in, everything stays on this device, so export a backup now and then.',
    booklets: 'Booklets', bookletsText: 'When a trip is over you can conclude it into a booklet. Concluding is deliberate: you confirm it, so it can’t happen by accident. Concluded trips appear as booklets on Home (booklets are still in beta). To make one a live trip again, use Restore under Manage trips in Settings.',
  },

  whatsNew: { title: 'What’s new', version: 'Version {version}', current: 'Current' },

  about: {
    title: 'About', version: 'Version', designed: 'Designed and tested by', icons: 'Icons used', iconsValue: 'Phosphor',
    designedText: 'Travelogue is designed and tested by the people who make it. It is a trip-planning app: plan days, stamp what you have done and keep every trip as a booklet. It works offline and can be installed on your home screen.', // extra
    iconsText: 'Icons are from Phosphor Icons, used under the MIT license.', // extra
    wordmark: 'Travelogue',
  },
}
