import type { Component } from 'vue'
import { PhDog, PhCat, PhRabbit, PhBird, PhFish, PhHorse, PhButterfly, PhPawPrint } from '@phosphor-icons/vue'
import type { AvatarGlyph } from '@/utils/avatar'
import { PhFoxIcon, PhWolfIcon, PhBearIcon, PhOwlIcon } from './animalIcons'

export const GLYPHS: Record<AvatarGlyph, Component> = {
  paw: PhPawPrint, dog: PhDog, cat: PhCat, fox: PhFoxIcon, wolf: PhWolfIcon, bear: PhBearIcon, rabbit: PhRabbit,
  owl: PhOwlIcon, bird: PhBird, fish: PhFish, horse: PhHorse, butterfly: PhButterfly,
}
