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
  describe('smarter recognition', () => {
    it('tags buying and shopping words as shopping', () => {
      expect(parseIdeaText('buying').category).toBe('shopping')
      expect(parseIdeaText('Buy sunscreen').category).toBe('shopping')
      expect(parseIdeaText('Bought gifts for mum')).toMatchObject({ category: 'shopping' })
      expect(parseIdeaText('Souvenir shopping').category).toBe('shopping')
      expect(parseIdeaText('Pick up groceries').category).toBe('shopping')
    })
    it('treats animals and zoos as sights & culture', () => {
      expect(parseIdeaText('go see the penguins')).toMatchObject({ category: 'culture', title: 'Penguins' })
      expect(parseIdeaText('See elephants').category).toBe('culture')
      expect(parseIdeaText('Visit the zoo').category).toBe('culture')
      expect(parseIdeaText('Go see lions at Berlin Zoo').category).toBe('culture')
    })
    it('"eat at <name>" is a place to eat and the rest is the name', () => {
      expect(parseIdeaText('Eat at Kagaya')).toMatchObject({ title: 'Kagaya', category: 'food' })
      expect(parseIdeaText('eat at kagaya')).toMatchObject({ title: 'Kagaya', category: 'food' })
      expect(parseIdeaText('eat at le petit prince')).toMatchObject({ title: 'Le Petit Prince', category: 'food' })
      expect(parseIdeaText('Eat at Kagaya at 7pm')).toMatchObject({ title: 'Kagaya', category: 'food', time: '19:00' })
    })
    it('an eating or buying verb wins over a word in the name', () => {
      expect(parseIdeaText('Eat at Museum Café').category).toBe('food')
      expect(parseIdeaText('Buy tickets at the museum')).toMatchObject({ category: 'shopping' })
    })
    it('knows more food, nature and event words', () => {
      expect(parseIdeaText('Sushi night').category).toBe('food')
      expect(parseIdeaText('Swimming at the lake').category).toBe('nature')
      expect(parseIdeaText('Football match').category).toBe('events')
    })
  })

  it('recognises cozy things to do at home', () => {
    for (const text of ['Manicure at home', 'Playing games at home', 'Watching a movie', 'Board game night', 'Face masks', 'Netflix'])
      expect(parseIdeaText(text).category, text).toBe('cozy')
    expect(parseIdeaText('Football match').category).toBe('events')
    expect(parseIdeaText('Buy board games').category).toBe('shopping')
    expect(parseIdeaText('Film festival').category).toBe('events')
  })
})

describe('times the way they are typed in Europe', () => {
  it.each([
    ['Dinner at Time Out Market 19.30', 'Time Out Market', '19:30'],
    ['Dinner at 19.30', 'Dinner', '19:30'],
    ['Train 9.15am', 'Train', '09:15'],
    ['Castle 10 Uhr', 'Castle', '10:00'],
    ['Castle um 10 Uhr', 'Castle', '10:00'],
    ['Museum 19.30 Uhr', 'Museum', '19:30'],
    ['Museum 19:30 Uhr', 'Museum', '19:30'],
    ['Museum 14h', 'Museum', '14:00'],
    ['Museum at 14h30', 'Museum', '14:30'],
    ['Check in from 15.00 at the hotel', 'Check in at the hotel', '15:00'],
  ])('%s', (input, title, time) => {
    expect(parseIdeaText(input)).toMatchObject({ title, time })
  })

  it.each([
    'Buy the 24h ticket', 'Metro pass 48h', 'Tickets €12.50', 'Entry 12.50 €', 'Coffee for CHF 4.50', 'The 9.11 Memorial',
    'Party on 12.05', 'Party on 12.05.', 'Wedding 3.10.2027', 'Gin 7.50 EUR', 'Walk 12.5', 'Visit 2 museums',
  ])('%s is left alone', (input) => {
    expect(parseIdeaText(input).time).toBeUndefined()
  })

  it('never leaves a bare number as the title', () => {
    expect(parseIdeaText('Coffee at 3').title).toBe('Coffee at 3')
  })
})
