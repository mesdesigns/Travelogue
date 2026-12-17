import { defineComponent, h, type PropType } from 'vue'

// Phosphor has no fox, wolf, bear or owl, so these four are drawn here in the same style as its "regular" set:
// 256 grid, 16-unit round strokes, no fills except the small eye and nose dots. They take the same `size` prop and inherit `currentColor`.
function icon(name: string, outline: string[], dots: [number, number, number][]) {
  return defineComponent({
    name,
    props: { size: { type: [Number, String] as PropType<number | string>, default: 24 }, weight: String },
    setup(p) {
      return () => h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 256 256', width: p.size, height: p.size, fill: 'none', 'aria-hidden': 'true' }, [
        ...outline.map((d) => h('path', { d, stroke: 'currentColor', 'stroke-width': 16, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
        ...dots.map(([cx, cy, r]) => h('circle', { cx, cy, r, fill: 'currentColor' })),
      ])
    },
  })
}

/** Wide cheeks, tall pointed ears, a narrow muzzle. */
export const PhFoxIcon = icon('FoxIcon',
  ['M32 40 L88 84 H168 L224 40 V112 L176 176 L128 224 L80 176 L32 112 Z'],
  [[92, 128, 9], [164, 128, 9], [128, 204, 9]])

/** Narrower skull and a longer muzzle than the fox, ears set further back. */
export const PhWolfIcon = icon('WolfIcon',
  ['M56 24 L104 76 H152 L200 24 V120 C200 156 176 184 160 212 C150 226 106 226 96 212 C80 184 56 156 56 120 Z', 'M108 176 L128 196 L148 176'],
  [[96, 118, 9], [160, 118, 9], [128, 200, 8]])

/** Round head, round ears. */
export const PhBearIcon = icon('BearIcon',
  ['M62 84 A28 28 0 1 1 100 52 M156 52 A28 28 0 1 1 194 84', 'M62 84 C48 104 44 124 44 148 C44 196 80 224 128 224 C176 224 212 196 212 148 C212 124 208 104 194 84 C178 64 154 56 128 56 C102 56 78 64 62 84 Z', 'M108 168 C108 160 148 160 148 168 C148 180 136 188 128 188 C120 188 108 180 108 168 Z'],
  [[92, 128, 9], [164, 128, 9]])

/** Big round eyes, a small beak and ear tufts. */
export const PhOwlIcon = icon('OwlIcon',
  ['M44 44 L84 68 C100 60 156 60 172 68 L212 44 V148 C212 192 176 224 128 224 C80 224 44 192 44 148 Z', 'M96 140 A24 24 0 1 0 96 92 A24 24 0 1 0 96 140 Z', 'M160 140 A24 24 0 1 0 160 92 A24 24 0 1 0 160 140 Z', 'M116 156 L128 176 L140 156 Z'],
  [[96, 116, 8], [160, 116, 8]])
