import { describe, expect, it } from 'vitest'
import { parseIdeaText } from '@/utils/ideaText'
import { periodOf } from '@/utils/planner'

describe('natural language ideas', () => {
  it('turns a sentence with a name and a time into a tagged idea in the right part of the day', () => {
    const r = parseIdeaText('Go to "museum name" at 17:30')
    expect(r).toMatchObject({ title: 'museum name', category: 'culture', time: '17:30' })
    expect(periodOf(r.time)).toBe('evening')
  })
  it('uses the name from quotes of any style', () => {
    expect(parseIdeaText('Go to “Musée d’Orsay” at 10:15')).toMatchObject({ title: 'Musée d’Orsay', category: 'culture', time: '10:15' })
  })
  it('works without quotes: drops the leading verb and the time phrase', () => {
    expect(parseIdeaText('Visit the Louvre museum at 5pm')).toMatchObject({ title: 'Louvre museum', category: 'culture', time: '17:00' })
    expect(parseIdeaText('go to the old town at 9:00')).toMatchObject({ title: 'Old town', category: 'culture', time: '09:00' })
  })
  it('keeps a bare title when there is nothing to parse', () => {
    expect(parseIdeaText('Louvre')).toEqual({ title: 'Louvre', category: null, time: undefined })
    expect(parseIdeaText('Pack 3 bags')).toEqual({ title: 'Pack 3 bags', category: null, time: undefined })
  })
  it('understands 12-hour times and parts of the day', () => {
    expect(parseIdeaText('Dinner at 8:30pm')).toMatchObject({ title: 'Dinner', category: 'food', time: '20:30' })
    expect(parseIdeaText('12am party')).toMatchObject({ category: 'events', time: '00:00' })
    expect(parseIdeaText('Sunset at the viewpoint in the evening')).toMatchObject({ title: 'Sunset at the viewpoint', category: 'nature', time: '19:00' })
    expect(parseIdeaText('Market tour tomorrow morning')).toMatchObject({ time: undefined })
  })
  it('ignores impossible times', () => {
    expect(parseIdeaText('Meet at 25:00')).toMatchObject({ time: undefined })
    expect(parseIdeaText('Lunch at 13pm')).toMatchObject({ time: undefined })
  })
  it('picks the tag that is mentioned first', () => {
    expect(parseIdeaText('Lunch at the museum café').category).toBe('food')
    expect(parseIdeaText('Train to Florence at 08:10').category).toBeNull() // getting around is no tag any more
    expect(parseIdeaText('Souvenir shopping').category).toBe('shopping')
    expect(parseIdeaText('Kayak tour').category).toBeNull()
    expect(parseIdeaText('Concert at 21:00').category).toBe('events')
    expect(parseIdeaText('Barcelona').category).toBeNull() // "bar" inside a word is not a bar
  })
  it('never returns an empty title', () => {
    expect(parseIdeaText('at 17:30').title).toBe('at 17:30')
    expect(parseIdeaText('   ').title).toBe('')
  })
})
