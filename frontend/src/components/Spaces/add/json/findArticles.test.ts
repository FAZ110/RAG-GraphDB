import { describe, expect, it } from 'vitest'
import { readField } from './articleFields'
import { findArticles } from './findArticles'

describe('findArticles', () => {
  it('finds the list inside a wrapper and skips its other fields', () => {
    const parsed = {
      status: 'ok',
      totalResults: 2,
      sources: ['Reuters'],
      articles: [{ content: 'A', author: 'X', tags: ['t'] }, { content: 'B' }],
    }
    expect(findArticles(parsed)).toEqual(parsed.articles)
  })

  it('looks past a wrapper that has a title of its own', () => {
    expect(findArticles({ title: 'Kanał', items: [{ text: 'A' }] })).toEqual([{ text: 'A' }])
  })

  it('keeps an article with a title but no content, to be reported', () => {
    expect(findArticles([{ title: 'Pusty' }])).toEqual([{ title: 'Pusty' }])
  })

  it('keeps top-level entries that hold no article', () => {
    expect(findArticles([{ content: 'A' }, null, 'B', { foo: 1 }])).toEqual([
      { content: 'A' },
      null,
      'B',
      { foo: 1 },
    ])
  })

  it('returns the value itself when nothing looks like an article', () => {
    expect(findArticles({ foo: 1 })).toEqual([{ foo: 1 }])
  })
})

describe('readField', () => {
  it('reads the field under other names, in English or Polish', () => {
    const record = { Headline: 'T', Treść: 'Tekst', Link: 'https://e.com' }
    expect(readField(record, 'title')).toBe('T')
    expect(readField(record, 'content')).toBe('Tekst')
    expect(readField(record, 'url')).toBe('https://e.com')
    expect(readField({ tytuł: 'Tytuł' }, 'title')).toBe('Tytuł')
  })

  it('prefers the usual name and skips empty or non-text values', () => {
    expect(readField({ text: 'B', content: 'A' }, 'content')).toBe('A')
    expect(readField({ content: '  ', body: 'B' }, 'content')).toBe('B')
    expect(readField({ url: 5, source: { name: 'X' }, link: 'L' }, 'url')).toBe('L')
  })

  it('joins content given as paragraphs', () => {
    expect(readField({ content: ['A', 'B'] }, 'content')).toBe('A\n\nB')
    expect(readField({ title: ['A'] }, 'title')).toBe('')
  })
})
