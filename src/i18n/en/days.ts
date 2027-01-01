// Days: Today and Planner in one screen with a view mode and an edit mode
export default {
  title: 'Days',
  slotHint: { morning: 'Plan your morning', afternoon: 'Plan your afternoon', evening: 'Plan your evening' },
  next: 'Next',
  here: 'Here',
  nextUp: {
    later: 'Later today', now: 'now', minutes: 'in {m} min', hours: 'in {h} h', hoursMinutes: 'in {h} h {m} min',
    directionsLabel: 'Directions to {title}',
  },
  slot: {
    putLabel: 'Put here: {place}',
    addTo: 'Add to {period}', defaultTime: 'gets {time} unless you type a time', noTime: 'no time unless you type one',
    ideas: 'Or pick one of your ideas', details: 'Add with more details',
  },
  total: { day: 'Day total', trip: 'Trip total' },
  drop: { toIdeas: 'Move to ideas' },
  move: {
    action: 'Move', moving: 'Moving {title}', hint: 'Pick a day, then where it goes.', hereLabel: 'Move here: {place}',
    noTime: 'no time', current: 'It is here now', toIdeas: 'To ideas', cancel: 'Cancel',
  },
}
