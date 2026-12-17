import { describe, expect, it } from 'vitest'
import en from '@/i18n/en'

// One word per thing: activities are stamped (ideas are not), "conclude" is the action, a booklet is the result.
function strings(node: unknown, path = ''): [string, string][] {
  if (typeof node === 'string') return [[path, node]]
  if (Array.isArray(node)) return node.flatMap((v, i) => strings(v, `${path}[${i}]`))
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k))
  return []
}
const all = strings(en)

describe('terminology in the English strings', () => {
  it('reads the strings', () => { expect(all.length).toBeGreaterThan(200) })
  it.each([
    [/ideas? stamped|stamp(ed|s)? (an |the )?ideas?/i, 'only activities are stamped, ideas are not'],
    [/create booklet|creating booklet/i, 'the action is "conclude trip"; the booklet is what it makes'],
    [/archiv/i, 'concluded trips are called concluded, not archived'],
    [/\.\.\./, 'use the ellipsis character “…”, not three dots'],
    [/"[^"]*\{[a-z]+\}[^"]*"/, 'quote placeholders with curly quotes “ ”, not straight ones'],
    [/\b(To-Do|Privacy & Data|Your Trips)\b/, 'sentence case for labels'],
  ])('never uses %s (%s)', (pattern) => {
    expect(all.filter(([, text]) => pattern.test(text)).map(([key]) => key)).toEqual([])
  })
})
