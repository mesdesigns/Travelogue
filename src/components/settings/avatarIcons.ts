import type { Component } from 'vue'
import {
  PhUser, PhUmbrella, PhAirplaneTilt, PhCompass, PhCamera, PhMountains, PhSailboat, PhBackpack, PhMapPin, PhGlobeHemisphereWest,
  PhTent, PhBicycle, PhSun, PhBinoculars, PhAnchor, PhTrain,
} from '@phosphor-icons/vue'
import type { AvatarGlyph } from '@/utils/avatar'

export const GLYPHS: Record<AvatarGlyph, Component> = {
  user: PhUser, umbrella: PhUmbrella, airplane: PhAirplaneTilt, compass: PhCompass, camera: PhCamera, mountains: PhMountains, sailboat: PhSailboat,
  backpack: PhBackpack, 'map-pin': PhMapPin, globe: PhGlobeHemisphereWest, tent: PhTent, bicycle: PhBicycle, sun: PhSun, binoculars: PhBinoculars, anchor: PhAnchor, train: PhTrain,
}
