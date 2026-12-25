// Days: Today and Planner in one screen with a view mode and an edit mode
export default {
  title: 'Days',
  emptyHint: 'Tap + to add something.',
  next: 'Next',
  slot: {
    put: 'Put here', putLabel: 'Put here: {place}',
    addTo: 'Add to {period}', defaultTime: 'gets {time} unless you type a time', noTime: 'no time unless you type one',
    ideas: 'Or pick one of your ideas', details: 'Add with more details',
  },
  drop: { toIdeas: 'Move to ideas' },
  move: {
    action: 'Move', moving: 'Moving {title}', hint: 'Pick a day, then where it goes.', here: 'Move here', hereLabel: 'Move here: {place}',
    noTime: 'no time', current: 'It is here now', toIdeas: 'To ideas', cancel: 'Cancel',
  },
}
