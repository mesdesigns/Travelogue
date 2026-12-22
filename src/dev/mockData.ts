// Sample trips for two uses, both loaded lazily from main.ts: the dev server (behind `import.meta.env.DEV`) and the demo sandbox (utils/mode.ts), which keeps them
// under its own "-demo" storage keys so a person's real trips are never mixed with them.
// Fills an EMPTY dev profile with trips in every state so the desktop shell, wheel, booklets, travel map and idea pool have something to show.
// `/?mock=reset` replaces whatever is stored on this dev origin; `/?mock=off` skips seeding. Dates are relative to today.
import type { Pinia } from 'pinia'
import type { Activity, Category, Idea, Trip } from '@/types'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { addDays, todayISO } from '@/utils/dates'
import { codeFromDestination, uid } from '@/utils/id'

type A = [offset: number, time: string | undefined, title: string, category: Category, done?: boolean]

const day = (start: string, n: number) => addDays(start, n)

function trip(destination: string, startOffset: number, length: number, colorIndex: number, acts: A[], ideas: [string, Category][], todos: [string, boolean][], extra: Partial<Trip> = {}): Trip {
  const today = todayISO()
  const start = addDays(today, startOffset)
  const now = Date.now()
  const activities: Activity[] = acts.map(([o, time, title, category, done]) => ({
    id: uid(), title, date: day(start, o), category, done: !!done,
    ...(time ? { time } : {}), ...(done ? { doneAt: now - 86400000 * Math.max(1, -startOffset - o) } : {}),
  }))
  const idea: Idea[] = ideas.map(([title, category]) => ({ id: uid(), title, category }))
  return {
    id: uid(), destination, code: codeFromDestination(destination), start, end: addDays(start, length - 1), colorIndex,
    activities, ideas: idea, todos: todos.map(([title, done]) => ({ id: uid(), title, done })), createdAt: now, ...extra,
  }
}

export function mockTrips(): { trips: Trip[]; conclude: string[] } {
  const lisbon = trip('Lisbon', -2, 7, 0, [
    [0, '09:30', 'Pastéis de Belém', 'food', true], [0, '11:00', 'Jerónimos Monastery', 'culture', true], [0, '19:30', 'Dinner in Alfama', 'food', true],
    [1, '10:00', 'Tram 28 to Graça', 'culture', true], [1, '14:00', 'LX Factory', 'shopping', true], [1, '20:00', 'Fado at Tasca do Chico', 'events'],
    [2, '09:00', 'Sintra day trip', 'nature'], [2, '13:00', 'Pena Palace', 'culture'], [2, '19:00', 'Seafood in Cascais', 'food'],
    [3, '10:30', 'Time Out Market', 'food'], [3, '16:00', 'Sunset at Miradouro da Senhora do Monte', 'nature'],
    [4, '11:00', 'Oceanário', 'nature'], [4, '15:00', 'Azulejo museum', 'culture'],
    [5, '10:00', 'Souvenir shopping on Rua Augusta', 'shopping'], [5, '18:00', 'Farewell dinner', 'food'],
  ], [['Day trip to Évora', 'culture'], ['Ginjinha tasting', 'food'], ['Rooftop bar in Chiado', 'events']],
  [['Check in online', true], ['Book Sintra tickets', true], ['Travel adapter', false], ['Offline maps', false]],
  { accommodationLink: 'https://maps.google.com/?q=Alfama+Lisbon' })

  const paris = trip('Paris', 30, 6, 3, [
    [0, '15:00', 'Check in near Le Marais', 'other'], [0, '19:00', 'Bistro dinner', 'food'],
    [1, '09:30', 'Louvre', 'culture'], [1, '14:00', 'Walk along the Seine', 'nature'],
    [2, '10:00', 'Musée d’Orsay', 'culture'], [2, '20:30', 'Evening at the Opéra', 'events'],
    [3, '09:00', 'Versailles', 'culture'],
  ], [['Montmartre at sunrise', 'nature'], ['Croissant crawl', 'food'], ['Shakespeare and Company', 'shopping'], ['Père Lachaise', 'culture']],
  [['Renew passport photo', false], ['Museum pass', false], ['Book train tickets', true]])

  const tokyo = trip('Tokyo', 120, 14, 4, [
    [0, '16:00', 'Arrive at Haneda', 'other'], [1, '09:00', 'Tsukiji outer market', 'food'], [1, '15:00', 'Senso-ji', 'culture'],
    [2, '10:00', 'teamLab Planets', 'events'], [3, '08:00', 'Day trip to Nikko', 'nature'], [5, '12:00', 'Shibuya and Harajuku', 'shopping'],
  ], [['Ramen in Shinjuku', 'food'], ['Ghibli Museum', 'culture'], ['Mount Takao hike', 'nature']],
  [['Rail pass', false], ['Pocket Wi-Fi', false], ['Yen', false]], { color: '#e0457b' })

  const iceland: Trip = {
    ...trip('Iceland', 0, 7, 6, [], [['Blue Lagoon', 'nature'], ['Golden Circle drive', 'nature'], ['Hot dog at Bæjarins Beztu', 'food'], ['Northern lights tour', 'events']], [['Decide on dates', false]]),
    undated: true, start: '2099-01-01', end: '2099-01-07',
  }

  const rome = trip('Rome', -210, 6, 1, [
    [0, '10:00', 'Colosseum', 'culture', true], [0, '20:00', 'Carbonara in Trastevere', 'food', true],
    [1, '09:00', 'Vatican Museums', 'culture', true], [1, '16:00', 'Gelato crawl', 'food', true],
    [2, '11:00', 'Villa Borghese', 'nature', true], [3, '10:00', 'Day trip to Ostia Antica', 'culture'], [4, '19:00', 'Aperitivo at Campo de’ Fiori', 'food'],
  ], [['Catacombs', 'culture']], [])

  const berlin = trip('Berlin', -95, 5, 2, [
    [0, '10:00', 'Museum Island', 'culture', true], [0, '19:00', 'Currywurst at Mauerpark', 'food', true], [1, '11:00', 'East Side Gallery', 'culture', true],
    [2, '09:30', 'Tempelhofer Feld', 'nature', true], [2, '22:00', 'Club night', 'events', true], [3, '14:00', 'Flea market', 'shopping'],
  ], [['Reichstag dome', 'culture']], [])

  const kyoto = trip('Kyoto', -400, 8, 5, [
    [0, '08:00', 'Fushimi Inari', 'culture', true], [1, '09:00', 'Arashiyama bamboo grove', 'nature', true], [1, '19:00', 'Kaiseki dinner', 'food', true],
    [2, '10:00', 'Tea ceremony', 'culture', true], [3, '11:00', 'Nishiki Market', 'food', true], [4, '09:00', 'Kinkaku-ji', 'culture', true],
  ], [], [])

  return { trips: [lisbon, paris, tokyo, iceland, rome, berlin, kyoto], conclude: [rome.id, berlin.id, kyoto.id] }
}

function fill(pinia: Pinia, signedIn = false) {
  const trips = useTripsStore(pinia)
  const settings = useSettingsStore(pinia)
  const { trips: list, conclude } = mockTrips()
  trips.replaceAll(list)
  for (const id of conclude) trips.concludeTrip(id)
  trips.select(list[0].id)
  settings.state.onboarded = true
  if (!settings.state.profile.displayName) settings.state.profile.displayName = 'Alex'
  for (const c of ['#e0457b', '#2f8f83']) settings.rememberColor(c)
  if (signedIn) signIn(pinia, list)
}

/** Sandbox only: looks like a person signed in on this device with a linked travel partner. Nothing here talks to a server (cloud is off in the sandbox). */
function signIn(pinia: Pinia, list: Trip[]) {
  const trips = useTripsStore(pinia)
  const settings = useSettingsStore(pinia)
  const s = settings.state
  s.account = { name: 'alex@example.com', server: 'demo.travelogue.invalid' }
  s.partner = { name: 'Sam', avatar: null }
  s.sync.auto = true
  s.sync.autoBackup = true
  s.sync.lastSyncedAt = Date.now() - 4 * 60_000
  // Paris is planned together with the partner (their to-dos stay private); Tokyo shares its to-dos too.
  const paris = list.find((t) => t.destination === 'Paris')
  const tokyo = list.find((t) => t.destination === 'Tokyo')
  if (paris) trips.setShared(paris.id, true)
  if (tokyo) { trips.setShared(tokyo.id, true); trips.setTodosShared(tokyo.id, true) }
}

/** Test sandbox with sample trips: fills the (separate, "-demo") storage on first entry. Later visits keep whatever the person did in it. An empty sandbox is not seeded. */
export async function seedSandboxData(pinia: Pinia) {
  if (useTripsStore(pinia).trips.length > 0) return
  fill(pinia, true)
}

export async function seedMockData(pinia: Pinia) {
  const q = new URLSearchParams(location.search).get('mock')
  if (q === 'off') return
  if (useTripsStore(pinia).trips.length > 0 && q !== 'reset') return
  fill(pinia)
  console.info('[dev] Travelogue filled with mock data (?mock=reset to redo, ?mock=off to skip)')
}
