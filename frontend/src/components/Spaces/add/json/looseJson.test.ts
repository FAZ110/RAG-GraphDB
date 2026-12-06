import { describe, expect, it } from 'vitest'
import { parseLooseJson } from './looseJson'

describe('parseLooseJson', () => {
  it('reads strict JSON as is', () => {
    expect(parseLooseJson('[{"content": "A"}]')).toEqual([{ content: 'A' }])
  })

  it('is undefined for plain text and for JSON it cannot repair', () => {
    expect(parseLooseJson('Jan Kowalski mieszka w Warszawie.')).toBeUndefined()
    expect(parseLooseJson('[{"content": "x"')).toBeUndefined()
  })

  it('unwraps a code fence', () => {
    expect(parseLooseJson('```json\n{"content": "A"}\n```')).toEqual({ content: 'A' })
  })

  it('drops comments and trailing commas but keeps them inside strings', () => {
    const text = `[
      // pierwszy
      {"content": "a, // b /* c */",},
      /* drugi */ {"content": "d",},
    ]`
    expect(parseLooseJson(text)).toEqual([{ content: 'a, // b /* c */' }, { content: 'd' }])
  })

  it('turns smart quotes into plain ones, leaving quotes inside text', () => {
    expect(parseLooseJson('{“content”: "Powiedział „tak”."}')).toEqual({
      content: 'Powiedział „tak”.',
    })
  })

  it('reads one object per line as a list', () => {
    expect(parseLooseJson('{"content": "A"}\n{"content": "B"}')).toEqual([
      { content: 'A' },
      { content: 'B' },
    ])
  })
})
