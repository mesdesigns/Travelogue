<script setup lang="ts">
import { useId } from 'vue'

// The stamp itself: the four-lobed clover (Figma "Shape Set") drawn like an inked passport stamp in the trip color.
// Double outline, the place around the top, the words around the bottom, the day in the middle, worn ink.
// `ring` is the bare outline used for the pulse on impact.
defineProps<{ color: string; ring?: boolean; place?: string; label?: string; day?: number; month?: string }>()
const id = useId()
const CLOVER = 'M5.17461 22.2842C3.36349 20.1144 2.27244 17.3138 2.27244 14.2564C2.27244 7.36501 7.81563 1.77842 14.6535 1.77842C17.7483 1.77842 20.5778 2.92278 22.7483 4.81454C24.9137 2.92278 27.7367 1.77842 30.8243 1.77842C37.6461 1.77842 43.1764 7.36501 43.1764 14.2564C43.1764 17.3138 42.0879 20.1144 40.281 22.2842C42.0879 24.4541 43.1764 27.2546 43.1764 30.312C43.1764 37.2034 37.6461 42.79 30.8243 42.79C27.7367 42.79 24.9138 41.6456 22.7483 39.7539C20.5778 41.6456 17.7483 42.79 14.6535 42.79C7.81563 42.79 2.27244 37.2034 2.27244 30.312C2.27244 27.2546 3.36349 24.4541 5.17461 22.2842Z'
</script>

<template>
  <svg v-if="!ring" viewBox="0 0 100 100" fill="none" aria-hidden="true" class="size-full overflow-visible">
    <defs>
      <!-- uneven ink: edges wobble a little, and fine specks are missing -->
      <filter :id="`ink-${id}`" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7" result="wobble" />
        <feDisplacementMap in="SourceGraphic" in2="wobble" scale="1.4" result="rough" />
        <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="1" seed="3" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 5.4" result="specks" />
        <feComposite in="rough" in2="specks" operator="in" />
      </filter>
      <path :id="`top-${id}`" d="M 26.5 50 A 23.5 23.5 0 0 1 73.5 50" />
      <path :id="`bottom-${id}`" d="M 20 50 A 30 30 0 0 0 80 50" />
    </defs>
    <g transform="translate(-0.5 0.6) scale(2.222)"><path :d="CLOVER" fill="#fdfcfb" fill-opacity="0.85" /></g>
    <g :filter="`url(#ink-${id})`" :stroke="color">
      <g transform="translate(-0.5 0.6) scale(2.222)">
        <path :d="CLOVER" :fill="color" fill-opacity="0.08" stroke-width="1.7" />
        <path data-ring="inner" :d="CLOVER" stroke-width="0.6" transform="translate(22.72 22.28) scale(0.9) translate(-22.72 -22.28)" />
      </g>
      <circle cx="50" cy="50" r="20" stroke-width="1.3" />
    </g>
    <g>
      <g :fill="color" stroke="none" font-family="var(--font-sans)" font-weight="700" text-anchor="middle">
        <!-- the name has half a small circle: long ones are condensed to fit it -->
        <text font-size="8.5" letter-spacing="0.5"><textPath :href="`#top-${id}`" startOffset="50%" :textLength="(place?.length ?? 0) > 9 ? 66 : undefined" lengthAdjust="spacingAndGlyphs">{{ place?.toUpperCase() }}</textPath></text>
        <text font-size="7.5" letter-spacing="0.6"><textPath :href="`#bottom-${id}`" startOffset="50%">{{ label?.toUpperCase() }}</textPath></text>
        <text x="23" y="52.5" font-size="7">★</text>
        <text x="77" y="52.5" font-size="7">★</text>
        <template v-if="day">
          <text x="50" y="52" font-size="19">{{ day }}</text>
          <text x="50" y="61.5" font-size="8" letter-spacing="0.8">{{ month?.toUpperCase() }}</text>
        </template>
      </g>
      <path v-if="!day" :stroke="color" d="M41 51 l6 6 l12 -14" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
    </g>
  </svg>
  <svg v-else viewBox="0 0 52 52" fill="none" aria-hidden="true" class="size-full overflow-visible">
    <path d="M4.54754 26C2.33368 23.3546 1 19.9402 1 16.2128C1 7.81099 7.77586 1 16.1343 1C19.9173 1 23.3761 2.39517 26.0292 4.70154C28.6762 2.39517 32.1269 1 35.9011 1C44.24 1 51 7.81099 51 16.2128C51 19.9402 49.6694 23.3546 47.4607 26C49.6694 28.6454 51 32.0598 51 35.7872C51 44.189 44.24 51 35.9011 51C32.1269 51 28.6762 49.6048 26.0292 47.2985C23.3761 49.6048 19.9173 51 16.1343 51C7.77586 51 1 44.189 1 35.7872C1 32.0598 2.33368 28.6454 4.54754 26Z" stroke-width="2" :stroke="color" />
  </svg>
</template>
