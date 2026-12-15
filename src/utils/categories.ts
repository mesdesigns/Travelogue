import type { Component } from 'vue'
import {
  PhForkKnife, PhPersonSimpleRun, PhBinoculars, PhBank, PhTree, PhFootprints, PhShoppingBag, PhSparkle,
} from '@phosphor-icons/vue'
import type { Category } from '@/types'

/** Category -> Phosphor icon + i18n key (planner.categories.<key>). */
export const CATEGORY_ICONS: Record<Category, Component> = {
  food: PhForkKnife,
  activity: PhPersonSimpleRun,
  sight: PhBinoculars,
  museum: PhBank,
  nature: PhTree,
  walk: PhFootprints,
  shopping: PhShoppingBag,
  other: PhSparkle,
}

export const categoryLabelKey = (c: Category) => `planner.categories.${c}`

/** Dot colours from the Figma idea-card variants. */
export const CATEGORY_COLORS: Record<Category, string> = {
  food: '#d4637f',
  activity: '#d9a520',
  sight: '#5f88c8',
  museum: '#c9853c',
  nature: '#5f9f52',
  walk: '#37a19d',
  shopping: '#9277cc',
  other: '#9a907f',
}
