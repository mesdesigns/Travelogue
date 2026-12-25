import type { Component } from 'vue'
import {
  PhForkKnife, PhBank, PhTree, PhShoppingBag, PhSparkle, PhTicket, PhCouch,
} from '@phosphor-icons/vue'
import { CATEGORIES, type Category, type Trip } from '@/types'

/** Category -> Phosphor icon + i18n key (planner.categories.<key>). */
export const CATEGORY_ICONS: Record<Category, Component> = {
  food: PhForkKnife,
  culture: PhBank,
  nature: PhTree,
  shopping: PhShoppingBag,
  events: PhTicket,
  cozy: PhCouch,
  other: PhSparkle,
}

export const categoryLabelKey = (c: Category) => `planner.categories.${c}`

/** Dot colors from the Figma idea-card variants. */
export const CATEGORY_COLORS: Record<Category, string> = {
  food: '#d4637f',
  culture: '#5f88c8',
  nature: '#5f9f52',
  shopping: '#9277cc',
  events: '#c9853c',
  cozy: '#3f9c98',
  other: '#9a907f',
}

/** Tags that existed before the merge, and where they went. */
const LEGACY: Record<string, Category> = { sight: 'culture', museum: 'culture', walk: 'nature', nightlife: 'events', activity: 'other', transport: 'other' }

/** Any stored value -> a current tag (old tags are merged, unknown ones become "other"). */
export function normalizeCategory(raw: unknown): Category {
  if (typeof raw === 'string') {
    if ((CATEGORIES as readonly string[]).includes(raw)) return raw as Category
    if (raw in LEGACY) return LEGACY[raw]
  }
  return 'other'
}
export const isKnownCategory = (raw: unknown): boolean =>
  typeof raw === 'string' && ((CATEGORIES as readonly string[]).includes(raw) || raw in LEGACY)

/** Converts the tags of a pool idea list (returns the same objects, tags fixed in place). */
export function migratePoolCategories<T extends { category: unknown }>(items: T[]): T[] {
  for (const i of items) i.category = normalizeCategory(i.category) as T['category']
  return items
}

/** Converts the tags of a saved trip in place. */
export function migrateTripCategories(trip: Trip): Trip {
  for (const a of trip.activities ?? []) a.category = normalizeCategory(a.category)
  for (const i of trip.ideas ?? []) i.category = normalizeCategory(i.category)
  return trip
}
