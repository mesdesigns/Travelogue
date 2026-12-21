// The You page: your travel numbers (the settings themselves live in settings.ts).
export default {
  stats: {
    heading: 'Your travels',
    trips: 'Trips', places: 'Places', days: 'Days away', stamped: 'Stamped', photos: 'Photos',
    byTag: 'Stamped by tag',
    empty: 'Stamp activities on a trip and your favorite kinds of things show up here.',
  },
  card: {
    label: 'Your passport',
    page: 'Page {n} of {total}',
    pages: { map: 'Travel map', shelf: 'Bookshelf', mix: 'What you do', stats: 'Your travels' },
  },
  shelf: {
    title: 'Bookshelf',
    count: 'No booklets yet | 1 booklet | {n} booklets',
    empty: 'Conclude a trip and its booklet lands on your shelf.',
    upcoming: '{destination}, still being planned',
    booklet: '{destination}, booklet',
  },
  mix: {
    title: 'What you do',
    empty: 'Stamp activities on a trip and what you like to do shows up here.',
    chart: 'Share of stamped activities per tag',
    persona: { food: 'Foodie', culture: 'Culture buff', nature: 'Nature lover', shopping: 'Shopper', events: 'Event goer', other: 'All-rounder' },
  },
}
