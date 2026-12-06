import { useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { inkFor, inkTint } from '@/design/inks'
import { cn } from '@/lib/utils'
import { typeName } from '../spaceText'
import { useMarginBar } from './useMarginBar'
import type { Tint } from './useReading'

export interface EntityMark {
  start: number
  end: number
  name: string
  label: string
}

interface Props {
  content: string
  marks: EntityMark[] | null
  lit: ReadonlySet<string>
  tints: Tint[]
  onPick: (name: string, position: number) => void
}

const INFERRED_TITLE =
  'Nazwa nie występuje w tym zdaniu. Model powiązał je z encją na podstawie kontekstu.'
const TEXT = { followed: 'var(--fg-subtle)', current: 'var(--fg)' }

function tintStyle({ ink, level, inferred }: Tint): CSSProperties {
  if (level === 'preview') {
    return { backgroundColor: inkTint(ink, inferred ? 8 : 14), color: 'var(--fg)' }
  }
  return {
    backgroundColor: 'transparent',
    color: TEXT[level],
    borderBottom: inferred && level === 'current' ? `1.5px dashed ${ink.color}` : undefined,
  }
}

function paragraphs(content: string): { text: string; start: number }[] {
  const out = []
  let cursor = 0
  for (const raw of content.split(/\n\s*\n/)) {
    const text = raw.trim()
    if (!text) continue
    const start = content.indexOf(text, cursor)
    out.push({ text, start })
    cursor = start + text.length
  }
  return out
}

export function ArticleText({ content, marks, lit, tints, onPick }: Props) {
  const following = tints.some((t) => t.level !== 'preview')
  const current = tints.find((t) => t.level === 'current')
  const textRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  useMarginBar(textRef, barRef, tints)

  const named = (from: number, to: number, within = marks ?? []): ReactNode[] => {
    const parts: ReactNode[] = []
    let last = from
    const here = within.filter((m) => m.end > from && m.start < to)
    for (const m of here) {
      if (m.start < last) continue
      const a = Math.max(m.start, from)
      const b = Math.min(m.end, to)
      if (a > last) parts.push(content.slice(last, a))
      const inner = here.filter((n) => n !== m && n.start >= m.start && n.end <= m.end)
      const ink = inkFor(m.label)
      const on = lit.has(m.name)
      parts.push(
        <mark
          key={`entity-${a}`}
          data-entity={m.name}
          title={`${m.name} (${typeName(m.label)})`}
          onClick={(e) => {
            e.stopPropagation()
            onPick(m.name, m.start)
          }}
          className="cursor-pointer bg-transparent text-inherit underline decoration-transparent decoration-2 underline-offset-4 transition-colors hover:decoration-(--ink)"
          style={
            {
              '--ink': ink.color,
              ...(on && {
                color: ink.color,
                backgroundColor: inkTint(ink, 16),
                boxShadow: `0 0 0 2px ${inkTint(ink, 16)}`,
              }),
            } as CSSProperties
          }
        >
          {named(a, b, inner)}
        </mark>
      )
      last = b
    }
    if (to > last) parts.push(content.slice(last, to))
    return parts
  }

  const render = (from: number, to: number): ReactNode[] => {
    const parts: ReactNode[] = []
    let last = from
    for (const tint of tints) {
      const a = Math.max(tint.span[0], last)
      const b = Math.min(tint.span[1], to)
      if (a >= b) continue
      parts.push(...named(last, a))
      parts.push(
        <mark
          key={`sentence-${a}`}
          data-fragment={tint.fragment ?? undefined}
          data-current={tint.level === 'current' || undefined}
          title={tint.inferred ? INFERRED_TITLE : undefined}
          className="box-decoration-clone text-inherit transition-[background-color,color] duration-200"
          style={tintStyle(tint)}
        >
          {named(a, b)}
        </mark>
      )
      last = b
    }
    parts.push(...named(last, to))
    return parts
  }

  return (
    <div
      ref={textRef}
      lang="pl"
      className={cn(
        'relative max-w-[65ch] space-y-5 text-justify font-serif text-[1.0625rem] leading-[1.75] hyphens-auto transition-colors duration-200',
        following ? 'text-fg-faint' : 'text-fg-soft'
      )}
    >
      <span
        ref={barRef}
        aria-hidden
        className="pointer-events-none absolute -left-4 w-[3px] opacity-0 transition-[top,height,opacity] duration-200"
        style={{ backgroundColor: current?.ink.color }}
      />
      {paragraphs(content).map(({ text, start }, i) => (
        <p
          key={i}
          className={cn(i === 0 && 'text-lg leading-[1.7]', i === 0 && !following && 'text-fg')}
        >
          {render(start, start + text.length)}
        </p>
      ))}
    </div>
  )
}
