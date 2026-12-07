// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { navTarget, rememberPlace } from './lastPlace'

describe('the analyses section remembers where it was left', () => {
  beforeEach(() => sessionStorage.clear())

  it('leads to the list until an analysis was opened', () => {
    expect(navTarget('/analyses', '/graph')).toBe('/analyses')
  })

  it('leads back to the last analysis, and to the list once it was left for it', () => {
    rememberPlace('/analyses/s1/a1', '')
    rememberPlace('/graph/s1', '')
    expect(navTarget('/analyses', '/graph')).toBe('/analyses/s1/a1')
    rememberPlace('/analyses', '?scope=mine')
    expect(navTarget('/analyses', '/graph')).toBe('/analyses?scope=mine')
  })

  it('goes to the list from inside the section', () => {
    rememberPlace('/analyses/s1/a1', '')
    expect(navTarget('/analyses', '/analyses/s1/a1')).toBe('/analyses')
  })

  it('never leads to an analysis not saved yet, nor changes other sections', () => {
    rememberPlace('/analyses/s1/a1', '')
    rememberPlace('/analyses/s1/new', '')
    expect(navTarget('/analyses', '/graph')).toBe('/analyses/s1/a1')
    expect(navTarget('/graph', '/')).toBe('/graph')
  })
})
