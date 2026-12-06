import { describe, expect, it } from 'vitest'
import { PULSE_DAYS, lastDays } from './days'

describe('lastDays', () => {
  it('fills the empty days and ends on today', () => {
    const days = lastDays(
      [{ day: '2026-12-06', articles: 2, analyses: 0, entities: 30 }],
      new Date(2026, 11, 6, 10)
    )
    expect(days).toHaveLength(PULSE_DAYS)
    expect(days.at(-1)).toMatchObject({ key: '2026-12-06', articles: 2, entities: 30 })
    expect(days[0]).toMatchObject({ key: '2026-11-23', articles: 0 })
  })
})
