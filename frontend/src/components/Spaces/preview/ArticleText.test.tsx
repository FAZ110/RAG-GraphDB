// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ArticleText } from './ArticleText'

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  }
)

const content = 'Zajmie się terminalem w Gdyni.'
const marks = [
  { start: 11, end: 29, name: 'Terminal w Gdyni', label: 'TERMINAL' },
  { start: 24, end: 29, name: 'Gdynia', label: 'MIASTO' },
]

it('renders a place inside a longer name as its own mark, picked on its own', () => {
  const onPick = vi.fn()
  const { container } = render(
    <ArticleText content={content} marks={marks} lit={new Set()} tints={[]} onPick={onPick} />
  )
  const outer = container.querySelector('[data-entity="Terminal w Gdyni"]')!
  const inner = outer.querySelector('[data-entity="Gdynia"]')!
  expect(outer.textContent).toBe('terminalem w Gdyni')
  expect(inner.textContent).toBe('Gdyni')
  expect(container.textContent).toBe(content)

  fireEvent.click(inner)
  expect(onPick).toHaveBeenCalledExactlyOnceWith('Gdynia', 24)
})
