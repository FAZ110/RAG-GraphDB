import { describe, expect, it } from 'vitest'
import { relativeDay } from './relativeDay'

describe('relativeDay', () => {
  const now = new Date(2026, 11, 6, 10)
  it('counts recent days and dates the rest', () => {
    expect(relativeDay(new Date(2026, 11, 6, 8).toISOString(), now)).toBe('dziś')
    expect(relativeDay(new Date(2026, 11, 5, 23).toISOString(), now)).toBe('wczoraj')
    expect(relativeDay(new Date(2026, 11, 2).toISOString(), now)).toBe('4 dni temu')
    expect(relativeDay(new Date(2026, 10, 20).toISOString(), now)).toBe('20 lis')
  })
})
