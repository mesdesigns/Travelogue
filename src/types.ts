export const CATEGORIES = ['food', 'activity', 'sight', 'museum', 'nature', 'walk', 'shopping', 'other'] as const
export type Category = (typeof CATEGORIES)[number]

export interface Activity {
  id: string
  title: string
  date: string // YYYY-MM-DD, must be within the trip
  time?: string // HH:mm
  category: Category
  done: boolean // "stamped"
  doneAt?: number
}

export interface Idea {
  id: string
  title: string
  category: Category
}

export interface Todo {
  id: string
  title: string
  done: boolean
}

export interface Booklet {
  createdAt: number
  cover?: string // data URL (resized) for now; moves to IndexedDB when the backend arrives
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
