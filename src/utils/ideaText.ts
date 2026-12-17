import type { Category } from '@/types'
import { DEFAULT_PERIOD_TIME } from '@/utils/planner'

// Turns what someone types into the ideas drawer ("Go to "Musée d'Orsay" at 17:30") into a title, a tag and
// (when there is one) a time. English only for now. Nothing here is mandatory: plain text stays plain text.
export interface ParsedIdea { title: string; category: Category | null; time?: string }

const L = '\\p{L}'
const word = (alts: string) => new RegExp(`(?<!${L})(?:${alts})(?!${L})`, 'iu')

// Listed in the order they win a tie; the keyword that comes first in the sentence decides.
const KEYWORDS: [Category, RegExp][] = [
  ['nightlife', word('bars?|pubs?|clubs?|nightclub|concert|show|theat(?:re|er)|party|festival|live music|cocktails?|drinks|karaoke|gig')],
  ['transport', word('train|bus|flight|airport|taxi|ferry|transfer|metro|subway|tram|station|rental car|shuttle')],
  ['culture', word('mus[eé]e|museo|museum|galler(?:y|ies)|exhibition|cathedral|church|castle|palace|temple|monument|tower|old town|landmark|sights?|ruins|memorial|library|abbey|mosque')],
  ['food', word('restaurant|caf[eé]|coffee|brunch|breakfast|lunch|dinner|bakery|eat|food|pizza|ramen|tapas|ice cream|street food|snack')],
  ['nature', word('parks?|hik(?:e|ing)|beach|lake|garden|trail|mountains?|viewpoint|waterfall|forest|walk|stroll|island|sunset|sunrise')],
  ['shopping', word('shop|shopping|mall|boutique|souvenirs?|market')],
  ['activity', word('tour|bike|biking|kayak|surf|ski|swim|climb|spa|gym|sports?|class|workshop|boat|cruise')],
]

function detectCategory(text: string): Category | null {
  let best: { category: Category; at: number } | null = null
  for (const [category, re] of KEYWORDS) {
    const m = re.exec(text)
    if (m && (!best || m.index < best.at)) best = { category, at: m.index }
  }
  return best?.category ?? null
}

const pad = (n: number) => String(n).padStart(2, '0')
function toTime(h: number, m: number, ap?: string): string | undefined {
  if (m < 0 || m > 59) return undefined
  const a = ap?.toLowerCase()
  if (a) { if (h < 1 || h > 12) return undefined; h = (h % 12) + (a === 'pm' ? 12 : 0) }
  else if (h < 0 || h > 23) return undefined
  return `${pad(h)}:${pad(m)}`
}

// "at 17:30", "17:30", "8:30pm", "at 5pm", "12am"; a bare number is never a time ("Visit 2 museums").
const CLOCK = /(?:\b(?:at|around|from)\s+)?(?<![\d:])(\d{1,2}):(\d{2})\s*(am|pm)?(?![\d:])/i
const HOUR_AP = /(?:\b(?:at|around|from)\s+)?(?<![\d:])(\d{1,2})\s?(am|pm)\b/i
const PART_OF_DAY = /\b(?:in the |this )?(morning|afternoon|evening)\b|\btonight\b/i

function extractTime(text: string): { time?: string; rest: string } {
  let m = CLOCK.exec(text)
  if (m) {
    const time = toTime(Number(m[1]), Number(m[2]), m[3])
    return time ? { time, rest: text.replace(m[0], ' ') } : { rest: text }
  }
  m = HOUR_AP.exec(text)
  if (m) {
    const time = toTime(Number(m[1]), 0, m[2])
    return time ? { time, rest: text.replace(m[0], ' ') } : { rest: text }
  }
  m = /\b(?:in the |this )(morning|afternoon|evening)\b|\btonight\b/i.exec(text)
  if (m) {
    const part = (m[1] ?? 'evening').toLowerCase() as 'morning' | 'afternoon' | 'evening'
    return { time: DEFAULT_PERIOD_TIME[part], rest: text.replace(m[0], ' ') }
  }
  return { rest: text }
}

const QUOTED = /["“„«]([^"“”„«»]{2,}?)["”“»]/
const LEADING_VERB = /^\s*(?:(?:let'?s|i want to|we want to|want to|plan to|try to|maybe)\s+)?(?:go to|go see|go for|visit|see|check out|explore|eat at|dinner at|lunch at|brunch at|breakfast at|drinks at|stroll through|walk through|walk along)\s+(?:the\s+)?(?=\S)/i

const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/^[\s,.;:–—-]+|[\s,.;:–—-]+$/g, '').replace(/\s+(?:at|on|in|around|from)$/i, '')
const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

export function parseIdeaText(input: string): ParsedIdea {
  const original = input.trim()
  if (!original) return { title: '', category: null, time: undefined }
  const category = detectCategory(original)
  const { time, rest } = extractTime(original)

  const quoted = QUOTED.exec(rest)
  if (quoted) return { title: tidy(quoted[1]), category, time }

  let title = tidy(rest)
  const hadVerb = LEADING_VERB.test(title)
  if (hadVerb) title = tidy(title.replace(LEADING_VERB, ''))
  if (!title) return { title: original, category, time }
  if (hadVerb) title = capital(title)
  return { title, category, time }
}
