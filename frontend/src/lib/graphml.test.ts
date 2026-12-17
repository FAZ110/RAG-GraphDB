// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { graphml } from './graphml'

const parsed = (text: string) => {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  expect(doc.querySelector('parsererror')).toBeNull()
  return doc
}

it('writes well-formed GraphML whatever the names hold', () => {
  const doc = parsed(
    graphml(
      [
        { id: 'a', name: 'Łódź & "S<y>n"\u0001', label: 'ORG' },
        { id: 'b', name: '', label: 'PERSON' },
      ],
      [{ id: 'e', source: 'a', target: 'b', type: 'ZNA' }]
    )
  )
  const captions = [...doc.querySelectorAll('data[key="label"]')].map((d) => d.textContent)
  expect(captions).toEqual(['Łódź & "S<y>n" ', 'b'])
  const edge = doc.querySelector('edge')!
  expect([edge.getAttribute('source'), edge.getAttribute('target')]).toEqual(['a', 'b'])
  expect(edge.textContent).toBe('ZNA')
})

it('writes the position, description and aliases only where there are some', () => {
  const doc = parsed(
    graphml(
      [
        {
          id: 'a',
          name: 'A',
          label: 'ORG',
          x: 0,
          y: -2.5,
          description: 'Klub',
          aliases: ['X', 'Y'],
        },
        { id: 'b', name: 'B', label: 'ORG', description: null, aliases: [] },
      ],
      []
    )
  )
  const fields = (id: string) =>
    Object.fromEntries(
      [...doc.querySelectorAll(`node[id="${id}"] data`)].map((d) => [
        d.getAttribute('key'),
        d.textContent,
      ])
    )
  expect(fields('a')).toEqual({
    label: 'A',
    kind: 'ORG',
    description: 'Klub',
    aliases: 'X; Y',
    x: '0',
    y: '-2.5',
  })
  expect(fields('b')).toEqual({ label: 'B', kind: 'ORG' })
})
