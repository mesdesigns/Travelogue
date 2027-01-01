import type { Category } from '@/types'
import { DEFAULT_PERIOD_TIME } from '@/utils/planner'

// Turns what someone types into the ideas drawer ("Go to "Musée d'Orsay" at 17:30") into a title, a tag and
// (when there is one) a time. English only for now. Nothing here is mandatory: plain text stays plain text.
export interface ParsedIdea { title: string; category: Category | null; time?: string }

const L = '\\p{L}'
const word = (alts: string) => new RegExp(`(?<!${L})(?:${alts})(?!${L})`, 'iu')

const ANIMALS = 'lions?|tigers?|elephants?|giraffes?|zebras?|penguins?|pandas?|koalas?|kangaroos?|monkeys?|apes?|gorillas?|orangutans?|bears?|wolf|wolves|foxes|fox|deer|reindeer|otters?|seals?|sea lions?|sharks?|dolphins?|turtles?|tortoises?|flamingos?|parrots?|owls?|eagles?|crocodiles?|alligators?|hippos?|rhinos?|cheetahs?|leopards?|camels?|llamas?|alpacas?|sloths?|lemurs?|meerkats?|pandas?|animals?|wildlife|zoo|aquarium|safari|petting zoo|sanctuary'

// Listed in the order they win a tie; the keyword that comes first in the sentence decides.
const KEYWORDS: [Category, RegExp][] = [
  ['cozy', word('cozy|cosy|manicure|pedicure|nails|face masks?|spa night|self[- ]care|bubble bath|movies?(?! (?:museum|festival))|netflix|board ?games?|video ?games?|puzzles?|pyjamas|pajamas')],
  ['events', word('bars?|pubs?|clubs?|nightclub|concerts?|shows?|theat(?:re|er)|opera|ballet|musical|party|parties|festivals?|live music|cocktails?|drinks|karaoke|gigs?|match|game|tickets?|stadium|comedy|DJ|rave')],
  ['nature', word('whale watching|parks?|hik(?:e|es|ing)|beach(?:es)?|lakes?|gardens?|trails?|mountains?|viewpoint|waterfalls?|forest|walk(?:s|ing)?|strolls?|island|sunsets?|sunrise|swim(?:s|ming)?|snorkel(?:l?ing)?|camp(?:ing)?|picnic|volcano|canyon|cliffs?|caves?|hot springs?|river|bay|cycling|national park')],
  ['culture', word(`mus[eé]e|museo|museums?|galler(?:y|ies)|exhibitions?|cathedral|church|castle|palace|temple|shrine|monument|towers?|old town|landmark|sights?|sightseeing|ruins|memorial|librar(?:y|ies)|abbey|mosque|fortress|statue|fort|bridge|historic|history|art|${ANIMALS}`)],
  ['food', word('restaurants?|caf[eé]s?|coffee|brunch|breakfast|lunch|dinner|bakery|eat(?:s|ing)?|food|pizza|ramen|sushi|burgers?|noodles?|kebab|bbq|tapas|ice cream|gelato|street food|snack|dessert|bistro|izakaya|patisserie|croissants?|cr[eê]pes?|falafel|wine tasting|tasting|dine|dining|bite|bagels?|waffles?')],
  ['shopping', word('shop(?:s|ping)?|malls?|boutiques?|souvenirs?|market|markets|buy(?:s|ing)?|bought|purchas(?:e|es|ing)|gifts?|presents?|groceries|supermarket|stores?|outlet|duty free|stock up|pick up')],
]

// Verbs at the start of the sentence say what the idea is about, more strongly than a word that happens to be in the name
// ("Eat at Museum Café" is food, "Buying sunscreen" is shopping). They win over any keyword.
const LEAD = String.raw`^\s*(?:(?:let'?s|i want to|we want to|want to|plan to|try to|maybe|please|remember to|need to|should|we should|i should)\s+)?`
const INTENTS: [Category, RegExp][] = [
  ['food', new RegExp(LEAD + String.raw`(?:eat(?:ing)?(?:\s+out)?|dine|dining|have\s+(?:a\s+|some\s+)?(?:coffee|lunch|dinner|breakfast|brunch|drinks?|bite)|grab\s+(?:a\s+|some\s+)?(?:bite|coffee|drink|snack|lunch|dinner)|get\s+(?:a\s+)?(?:coffee|bite|snack)|try\s+(?:the\s+)?(?:local\s+)?(?:food|cuisine|dishes|street food))(?![\p{L}])`, 'iu')],
  ['shopping', new RegExp(LEAD + String.raw`(?:buy(?:ing)?|bought|purchase|shop(?:ping)?|get\s+(?:some\s+)?(?:souvenirs?|gifts?|presents?)|pick\s+up|stock\s+up)(?![\p{L}])`, 'iu')],
  ['culture', new RegExp(LEAD + String.raw`(?:go\s+see|see|watch|spot|feed|meet|pet|visit|check\s+out)\s+(?:the\s+|some\s+|a\s+|an\s+|all\s+the\s+)?(?:${ANIMALS})(?![\p{L}])`, 'iu')],
  ['nature', new RegExp(LEAD + String.raw`(?:go\s+)?(?:hik(?:e|ing)|swim(?:ming)?|snorkel(?:l?ing)?|camp(?:ing)?|cycl(?:e|ing)|picnic)(?![\p{L}])`, 'iu')],
  // staying in; last, so that "Buy board games" or "Eat at home" keep what the verb says
  ['cozy', word('at home|movie night|game night|board ?games?|video ?games?|watch(?:ing)? (?:a |some )?(?:movie|film)s?')],
]

function detectCategory(text: string): Category | null {
  for (const [category, re] of INTENTS) if (re.test(text)) return category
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

// "at 17:30", "17:30", "8:30pm", "at 5pm", "12am", and the way times are typed in Europe: "19.30", "um 10 Uhr", "14h".
// A bare number is never a time ("Visit 2 museums").
const PREP = String.raw`(?:\b(at|around|from|um)\s+)?`
const CLOCK = new RegExp(PREP + String.raw`(?<![\d:])(\d{1,2}):(\d{2})\s*(am|pm)?(?![\d:])(?:\s*uhr\b)?`, 'i')
// A dot also writes prices and dates, so "19.30" only counts after "at", before "am / pm / Uhr / h", or at the very end.
const DOT = new RegExp(PREP + String.raw`(?<![\d:.,])(\d{1,2})\.(\d{2})(?!\d|[.:]\d)(?:\s*(am|pm|uhr|h)\b)?`, 'i')
const UHR = new RegExp(PREP + String.raw`(?<![\d:.,])(\d{1,2})\s*uhr\b`, 'i')
// "14h", "14h30"; without "at" or minutes only at the end, so "24h ticket" stays text.
const H = new RegExp(PREP + String.raw`(?<![\d:.,])(\d{1,2})h(\d{2})?(?![\p{L}\d])`, 'iu')
const HOUR_AP = /(?:\b(?:at|around|from)\s+)?(?<![\d:.])(\d{1,2})\s?(am|pm)\b/i
const MONEY = /[€$£¥]|\b(?:eur|usd|gbp|chf|euros?)\b/i
const atEnd = (text: string, m: RegExpExecArray) => !text.slice(m.index + m[0].length).trim()

/** The first clock time written in the text: what to cut out, and what it says. */
function findClock(text: string): { match: string; time: string | undefined } | null {
  let m = CLOCK.exec(text)
  if (m) return { match: m[0], time: toTime(Number(m[2]), Number(m[3]), m[4]) }
  m = DOT.exec(text)
  if (m && !MONEY.test(text)) {
    const suffix = m[4]?.toLowerCase()
    const isTime = suffix || m[1] || (atEnd(text, m) && !/\b(?:on|am)\s+$/i.test(text.slice(0, m.index)))
    if (isTime) return { match: m[0], time: toTime(Number(m[2]), Number(m[3]), suffix === 'am' || suffix === 'pm' ? suffix : undefined) }
  }
  m = UHR.exec(text)
  if (m) return { match: m[0], time: toTime(Number(m[2]), 0) }
  m = H.exec(text)
  if (m && (m[1] || m[3] || atEnd(text, m))) return { match: m[0], time: toTime(Number(m[2]), Number(m[3] ?? 0)) }
  m = HOUR_AP.exec(text)
  if (m) return { match: m[0], time: toTime(Number(m[1]), 0, m[2]) }
  return null
}
const PART_OF_DAY = /\b(?:in the |this )?(morning|afternoon|evening)\b|\btonight\b/i

function extractTime(text: string): { time?: string; rest: string } {
  const clock = findClock(text)
  if (clock) return clock.time ? { time: clock.time, rest: text.replace(clock.match, ' ') } : { rest: text }
  const m = PART_OF_DAY.exec(text)
  if (m) {
    const part = (m[1] ?? 'evening').toLowerCase() as 'morning' | 'afternoon' | 'evening'
    return { time: DEFAULT_PERIOD_TIME[part], rest: text.replace(m[0], ' ') }
  }
  return { rest: text }
}

const QUOTED = /["“„«]([^"“”„«»]{2,}?)["”“»]/
const LEADING_VERB = /^\s*(?:(?:let'?s|i want to|we want to|want to|plan to|try to|maybe)\s+)?(?:go to|go see|go for|visit|see|check out|explore|eat(?:ing)? (?:at|in)|dine (?:at|in)|have (?:a )?(?:dinner|lunch|brunch|breakfast|coffee|drinks?) (?:at|in)|dinner (?:at|in)|lunch (?:at|in)|brunch (?:at|in)|breakfast (?:at|in)|coffee (?:at|in)|drinks (?:at|in)|stroll through|walk through|walk along)\s+(?:the\s+)?(?=\S)/i
// After these the rest is the name of a place to eat or drink at ("Eat at kagaya" -> Kagaya, food).
const PLACE_VERB = /^\s*(?:(?:let'?s|i want to|we want to|want to|plan to|try to|maybe)\s+)?(?:eat(?:ing)? (?:at|in)|dine (?:at|in)|have (?:a )?(?:dinner|lunch|brunch|breakfast|coffee|drinks?) (?:at|in)|(?:dinner|lunch|brunch|breakfast|coffee|drinks) (?:at|in))\s/i
const SMALL = new Set(['the', 'a', 'an', 'of', 'de', 'la', 'le', 'les', 'du', 'des', 'di', 'da', 'van', 'von', 'and', 'et', 'y', 'by', 'at', 'in', 'on', 'el', 'al'])
const titleCase = (s: string) => s.split(' ').map((w, i) => (i > 0 && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ')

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
  if (hadVerb && !/\p{L}/u.test(title)) return { title: tidy(rest), category, time } // "Coffee at 3" must not become "3"
  if (!title) return { title: original, category, time }
  if (hadVerb) title = PLACE_VERB.test(rest) && title === title.toLowerCase() ? titleCase(title) : capital(title)
  return { title, category, time }
}
