import { defineComponent, h, type PropType } from 'vue'

// Cute, front-facing animals for the profile picture, drawn here (Phosphor's animals are side views and not very friendly).
// They loosely follow Phosphor's "regular" look (256 grid, 16-unit round strokes) but are rounder and softer on purpose.
// Path prefixes: "mirror:" also draws the path flipped left-right, "fill:" fills the shape instead of only outlining it.
function icon(name: string, parts: string[], dots: [number, number, number][] = []) {
  const stroke = { stroke: 'currentColor', 'stroke-width': 16, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
  const draw = (part: string) => {
    const mirror = part.startsWith('mirror:')
    const rest = mirror ? part.slice(7) : part
    const filled = rest.startsWith('fill:')
    const path = h('path', { d: filled ? rest.slice(5) : rest, ...stroke, fill: filled ? 'currentColor' : 'none' })
    return mirror ? [path, h('g', { transform: 'translate(256 0) scale(-1 1)' }, [path])] : [path]
  }
  return defineComponent({
    name,
    props: { size: { type: [Number, String] as PropType<number | string>, default: 24 }, weight: String },
    setup(p) {
      return () => h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 256 256', width: p.size, height: p.size, fill: 'none', 'aria-hidden': 'true' }, [
        ...parts.flatMap(draw),
        ...dots.map(([cx, cy, r]) => h('circle', { cx, cy, r, fill: 'currentColor' })),
      ])
    },
  })
}

export const PhCatIcon = icon('CatIcon',
  ['M44 124 C44 92 46 60 52 34 L100 70 C118 66 138 66 156 70 L204 34 C210 60 212 92 212 124 C212 182 176 214 128 214 C80 214 44 182 44 124 Z', 'M128 156 C124 172 112 178 102 172', 'M128 156 C132 172 144 178 154 172'],
  [[92, 128, 10], [164, 128, 10], [128, 150, 8]])

export const PhDogIcon = icon('DogIcon',
  ['M72 66 C96 54 160 54 184 66 C204 78 208 112 204 150 C198 196 164 216 128 216 C92 216 58 196 52 150 C48 112 52 78 72 66 Z', 'mirror:M64 76 C38 74 26 100 30 134 C32 156 54 160 64 144', 'M128 176 V190 M108 192 C116 202 140 202 148 192', 'fill:M110 150 H146 C146 164 136 174 128 174 C120 174 110 164 110 150 Z'],
  [[96, 124, 10], [160, 124, 10]])

export const PhRabbitIcon = icon('RabbitIcon',
  ['mirror:M96 104 C70 74 68 22 92 22 C116 22 120 72 112 100', 'M128 96 C170 96 210 124 210 166 C210 204 174 224 128 224 C82 224 46 204 46 166 C46 124 86 96 128 96 Z', 'M128 188 C124 202 112 206 104 200', 'M128 188 C132 202 144 206 152 200'],
  [[94, 164, 10], [162, 164, 10], [128, 178, 8]])

export const PhFoxIcon = icon('FoxIcon',
  ['M34 34 L96 76 C116 70 140 70 160 76 L222 34 C230 76 232 112 236 140 L200 168 C184 196 156 216 128 224 C100 216 72 196 56 168 L20 140 C24 112 26 76 34 34 Z'],
  [[92, 128, 10], [164, 128, 10], [128, 194, 11]])

export const PhWolfIcon = icon('WolfIcon',
  ['M52 30 L98 72 C114 66 142 66 158 72 L204 30 V132 C204 182 172 214 128 214 C84 214 52 182 52 132 Z', 'M104 164 C104 152 152 152 152 164 V176 C152 192 140 200 128 200 C116 200 104 192 104 176 Z'],
  [[92, 122, 10], [164, 122, 10], [128, 170, 9]])

export const PhBearIcon = icon('BearIcon',
  ['mirror:M66 84 A26 26 0 1 1 100 52', 'M66 84 C50 104 46 124 46 148 C46 196 82 224 128 224 C174 224 210 196 210 148 C210 124 206 104 190 84 C174 64 152 56 128 56 C104 56 82 64 66 84 Z', 'M108 172 C108 162 148 162 148 172 C148 184 136 192 128 192 C120 192 108 184 108 172 Z'],
  [[92, 128, 10], [164, 128, 10]])

export const PhOwlIcon = icon('OwlIcon',
  ['M44 40 L86 66 C102 58 154 58 170 66 L212 40 V150 C212 194 176 224 128 224 C80 224 44 194 44 150 Z', 'M96 144 A26 26 0 1 0 96 92 A26 26 0 1 0 96 144 Z', 'M160 144 A26 26 0 1 0 160 92 A26 26 0 1 0 160 144 Z', 'fill:M116 158 L128 178 L140 158 Z'],
  [[96, 118, 9], [160, 118, 9]])

export const PhBirdIcon = icon('BirdIcon',
  ['M128 44 C170 44 206 80 206 130 C206 180 172 216 128 216 C84 216 50 180 50 130 C50 80 86 44 128 44 Z', 'M128 44 C124 28 112 22 102 26 M128 44 C134 24 150 20 160 28', 'fill:M112 140 L128 164 L144 140 Z'],
  [[94, 116, 10], [162, 116, 10]])

export const PhFishIcon = icon('FishIcon',
  ['M36 128 C64 72 142 62 180 102 L224 70 V186 L180 154 C142 194 64 184 36 128 Z', 'M64 142 C72 152 84 154 92 148'],
  [[92, 112, 10]])

export const PhHorseIcon = icon('HorseIcon',
  ['mirror:M82 28 L104 62', 'M96 62 C112 56 144 56 160 62 C186 76 196 108 188 138 C184 156 176 168 172 184 C168 212 152 224 128 224 C104 224 88 212 84 184 C80 168 72 156 68 138 C60 108 70 76 96 62 Z', 'M96 170 C112 162 144 162 160 170', 'M128 58 C120 44 126 34 138 30'],
  [[96, 116, 10], [160, 116, 10], [112, 198, 8], [144, 198, 8]])

export const PhButterflyIcon = icon('ButterflyIcon',
  ['mirror:M120 112 C98 44 30 54 40 106 C46 134 90 136 120 120', 'mirror:M120 134 C88 136 62 160 72 190 C82 216 114 196 122 154', 'M128 96 V204', 'mirror:M128 96 C124 74 114 62 102 58'])
