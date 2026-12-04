// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { graphml } from './graphml'

it('writes well-formed GraphML whatever the names hold', () => {
  const text = graphml(
    [
      { id: 'a', name: 'Łódź & "S<y>n"\u0001', label: 'ORG' },
      { id: 'b', name: '', label: 'PERSON' },
    ],
    [{ id: 'e', source: 'a', target: 'b', type: 'ZNA' }]
  )
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  expect(doc.querySelector('parsererror')).toBeNull()

  const captions = [...doc.querySelectorAll('data[key="label"]')].map((d) => d.textContent)
  expect(captions).toEqual(['Łódź & "S<y>n" ', 'b'])
  const edge = doc.querySelector('edge')!
  expect([edge.getAttribute('source'), edge.getAttribute('target')]).toEqual(['a', 'b'])
  expect(edge.textContent).toBe('ZNA')
})
