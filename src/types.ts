// Broad tags that fit most things you do. Older data used sight / museum / walk / activity / nightlife / transport: see normalizeCategory.
export const CATEGORIES = ['food', 'culture', 'nature', 'shopping', 'events', 'cozy', 'other'] as const
export type Category = (typeof CATEGORIES)[number]

/** What something costs: both set or neither. The currency is an ISO 4217 code (see utils/money.ts). */
export interface Price {
  price?: number
  currency?: string
}

export interface Activity extends Price {
  id: string
  title: string
  date: string // YYYY-MM-DD, must be within the trip
  time?: string // HH:mm
  category: Category
  done: boolean // "stamped"
  doneAt?: number
  link?: string // web address (for example Google Maps), http(s) only
  photo?: string // data URL (resized JPEG) taken or picked for this activity; it shows in the booklet once the trip is concluded
}

export interface Idea extends Price {
  id: string
  title: string
  category: Category
  time?: string // HH:mm, when the idea was written with one ("... at 17:30"); used when it gets planned
}

/** An idea waiting in the pool of a color. Color means "same place": the pool feeds the next trip of that color. */
export interface PoolIdea extends Idea {
  colorIndex: number // 0–7 into TRIP_COLORS (the nearest preset when `color` is set)
  color?: string // custom color #rrggbb of the trip it came from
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
  /** No dates chosen yet: start/end hold a far-away placeholder week (see utils/dates.ts) so day-based screens keep working; it shows as Day 1–7. */
  undated?: boolean
  /** Where the trip stays (a booking or maps link); Today offers it as a quick button. */
  accommodationLink?: string
  colorIndex: number // 0–7 into TRIP_COLORS (the nearest preset when `color` is set)
  color?: string // custom color #rrggbb; wins over colorIndex when set (see utils/tripColor.ts)
  activities: Activity[]
  ideas: Idea[]
  todos: Todo[]
  place?: { lat: number; lon: number } // where it is on the travel map, set by hand; without it the destination name is matched against utils/places.ts
  booklet?: Booklet // set once the trip is concluded into a booklet
  createdAt: number
  updatedAt?: number // last edit on any device; lets sync keep the newest copy
  /**
   * To-dos always sync between your own devices. On a trip shared with the travel partner they stay private unless this is true.
   * (Older versions used it as "leave this device at all": see `todosSynced`.)
   */
  todosShared?: boolean
  /** Only in the cloud copy: its to-do list is complete. Copies written by older versions lack it and have their to-dos stripped. */
  todosSynced?: boolean
  /** Shared trips only: when the private to-do list last changed (the partner's channel never carries it). */
  todosUpdatedAt?: number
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
