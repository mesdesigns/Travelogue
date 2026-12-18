import type { Component } from 'vue'
import { PhPawPrint } from '@phosphor-icons/vue'
import type { AvatarGlyph } from '@/utils/avatar'
import {
  PhCatIcon, PhDogIcon, PhRabbitIcon, PhFoxIcon, PhWolfIcon, PhBearIcon, PhOwlIcon, PhBirdIcon, PhFishIcon, PhHorseIcon, PhButterflyIcon,
} from './animalIcons'

export const GLYPHS: Record<AvatarGlyph, Component> = {
  paw: PhPawPrint, dog: PhDogIcon, cat: PhCatIcon, fox: PhFoxIcon, wolf: PhWolfIcon, bear: PhBearIcon, rabbit: PhRabbitIcon,
  owl: PhOwlIcon, bird: PhBirdIcon, fish: PhFishIcon, horse: PhHorseIcon, butterfly: PhButterflyIcon,
}
