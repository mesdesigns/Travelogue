// Broad tags that fit most things you do. Older data used sight / museum / walk: see normalizeCategory.
export const CATEGORIES = ['food', 'culture', 'nature', 'activity', 'shopping', 'nightlife', 'transport', 'other'] as const
export type Category = (typeof CATEGORIES)[number]

export interface Activity {
  id: string
  title: string
  date: string // YYYY-MM-DD, must be within the trip
  time?: string // HH:mm
  category: Category
  done: boolean // "stamped"
  doneAt?: number
  link?: string // web address (for example Google Maps), http(s) only
}

export interface Idea {
  id: string
  title: string
  category: Category
  time?: string // HH:mm, when the idea was written with one ("... at 17:30"); used when it gets planned
}

/** An idea waiting in the pool of a colour. Colour means "same place": the pool feeds the next trip of that colour. */
export interface PoolIdea extends Idea {
  colorIndex: number // 0–7 into TRIP_COLORS
  from: string // where it came from, e.g. "Paris 2027"
}

export interface Todo {
  id: string
  title: string
  done: boolean
}

export interface Booklet {
  createdAt: number
  cover?: string // data URL (resized) for now; moves to IndexedDB when the backend arrives
  skipped?: number // activities that were not stamped; they moved to the idea pool when the trip was concluded
}

export interface Trip {
  id: string
  destination: string
  code: string // 3-letter badge, e.g. PAR
  start: string
  end: string
  colorIndex: number // 0–7 into TRIP_COLORS
  activities: Activity[]
  ideas: Idea[]
  todos: Todo[]
  booklet?: Booklet // set once the trip is concluded into a booklet
  createdAt: number
  updatedAt?: number // last edit on any device; lets sync keep the newest copy
  shared?: boolean // edited together with the travel partner (synced through shared_trips instead of the personal copy)
}

export const TRIP_COLORS = [
  '#be123c', '#b4532a', '#4d7c3a', '#2a4d8f', '#6b4fa0', '#613f26', '#63a6a1', '#d17aac',
] as const

export type TextSize = 'small' | 'default' | 'large' | 'largest'
export type DistanceUnit = 'km' | 'mi'
export type TemperatureUnit = 'c' | 'f'
export type WeekStart = 'monday' | 'sunday' | 'saturday'
export type Language = 'system' | 'en' | 'de' | 'fr' | 'ja'
export type Currency = 'trip' | 'EUR' | 'USD' | 'GBP' | 'CHF' | 'JPY'
