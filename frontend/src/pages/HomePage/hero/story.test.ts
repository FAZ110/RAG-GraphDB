import { describe, expect, it } from 'vitest'
import { changeHeadline, lastVisit, sinceWord, visitText } from './story'

const now = new Date(2026, 11, 6, 10, 0)

describe('visitText', () => {
  it('names today and yesterday with the time, older days by date', () => {
    expect(visitText(new Date(2026, 11, 6, 9, 12), now)).toBe('dziś, 09:12')
    expect(visitText(new Date(2026, 11, 5, 18, 40), now)).toBe('wczoraj, 18:40')
    expect(visitText(new Date(2026, 11, 1, 8, 0), now)).toBe('1 grudnia')
  })
})

describe('sinceWord', () => {
  it('names today by the time, yesterday by name, older days by date', () => {
    expect(sinceWord(new Date(2026, 11, 6, 9, 12), now)).toBe('09:12')
    expect(sinceWord(new Date(2026, 11, 5, 18, 40), now)).toBe('wczoraj')
    expect(sinceWord(new Date(2026, 11, 1, 8, 0), now)).toBe('1 grudnia')
  })
})

describe('lastVisit', () => {
  it('gives the exact time of the previous visit', () => {
    expect(lastVisit(new Date(2026, 11, 5, 18, 40).toISOString(), now)).toBe(
      'Ostatnia wizyta: wczoraj, 18:40'
    )
    expect(lastVisit(null, now)).toBeUndefined()
  })
})

describe('changeHeadline', () => {
  const since = new Date(2026, 11, 5, 18, 40).toISOString()
  const held = { articles: 43, entities: 625 }
  const sentence = (change: Parameters<typeof changeHeadline>[0]) =>
    changeHeadline(change, now)
      .phrases.map((phrase) => phrase.text)
      .join('')

  it('marks only the counts as figures', () => {
    const figures = changeHeadline(
      { since, ...held, newArticles: 18, newEntities: 188, editedAnalyses: 0 },
      now
    )
      .phrases.filter((phrase) => phrase.figure)
      .map((phrase) => phrase.text)
    expect(figures).toEqual(['188 encji', '18 artykułów'])
  })

  it('leads with new entities and the articles they came from', () => {
    expect(sentence({ since, ...held, newArticles: 18, newEntities: 188, editedAnalyses: 0 })).toBe(
      'Od wczoraj przybyło 188 encji z 18 artykułów.'
    )
  })

  it('puts the source articles in the genitive', () => {
    expect(sentence({ since, ...held, newArticles: 1, newEntities: 13, editedAnalyses: 0 })).toBe(
      'Od wczoraj przybyło 13 encji z 1 artykułu.'
    )
    expect(sentence({ since, ...held, newArticles: 3, newEntities: 40, editedAnalyses: 0 })).toBe(
      'Od wczoraj przybyło 40 encji z 3 artykułów.'
    )
  })

  it('agrees the verb with a single entity', () => {
    expect(sentence({ since, ...held, newArticles: 0, newEntities: 1, editedAnalyses: 0 })).toBe(
      'Od wczoraj przybyła 1 encja.'
    )
  })

  it('falls back to articles while none has been read yet', () => {
    expect(sentence({ since, ...held, newArticles: 3, newEntities: 0, editedAnalyses: 0 })).toBe(
      'Od wczoraj przybyły 3 artykuły.'
    )
  })

  it('names edited analyses when nothing was added', () => {
    expect(sentence({ since, ...held, newArticles: 0, newEntities: 0, editedAnalyses: 1 })).toBe(
      'Od wczoraj zmieniła się 1 analiza.'
    )
  })

  it('says nothing changed, with what the space holds below', () => {
    const quiet = { newArticles: 0, newEntities: 0, editedAnalyses: 0 }
    const story = changeHeadline({ since, ...held, ...quiet }, now)
    expect(sentence({ since, ...held, ...quiet })).toBe('Bez zmian od wczoraj.')
    expect(story.note?.map((phrase) => phrase.text).join('')).toBe('43 artykuły · 625 encji')
  })

  it('shows what the space holds on a first visit, and says when it is empty', () => {
    const quiet = { newArticles: 0, newEntities: 0, editedAnalyses: 0 }
    expect(changeHeadline({ since: null, ...held, ...quiet }, now).note).toHaveLength(3)
    expect(sentence({ since: null, articles: 0, entities: 0, ...quiet })).toBe(
      'Przestrzeń czeka na pierwsze artykuły.'
    )
  })
})
