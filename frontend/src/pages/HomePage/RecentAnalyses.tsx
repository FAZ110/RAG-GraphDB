import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Swatch, focusRing, surface } from '@/components/deck'
import { inkFor } from '@/design/inks'
import { cn } from '@/lib/utils'
import type { AnalysisListItem } from '@/types/analysis'
import { relativeDay } from './relativeDay'

const SHOWN = 12

interface Props {
  analyses: AnalysisListItem[]
}

export function RecentAnalyses({ analyses }: Props) {
  const [now] = useState(() => new Date())
  return (
    <section aria-labelledby="analyses-title" className={cn(surface, 'flex min-h-0 flex-col')}>
      <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
        <h2 id="analyses-title" className="font-semibold text-fg">
          Ostatnie analizy
        </h2>
        <Link to="/analyses" className={cn('text-xs text-fg-subtle hover:text-fg', focusRing)}>
          Wszystkie
        </Link>
      </header>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {analyses.length === 0 && (
          <li className="px-5 py-4 text-sm text-fg-subtle">
            Analiza zbiera wybrane encje na płótnie.{' '}
            <Link to="/analyses" className="font-semibold text-fg underline underline-offset-4">
              Zacznij pierwszą
            </Link>
          </li>
        )}
        {analyses.slice(0, SHOWN).map((a) => (
          <li key={a.id} className="border-b border-line-soft">
            <Link
              to={`/analyses/${a.space_id}/${a.id}`}
              className={cn(
                'flex flex-col gap-0.5 px-5 py-3 transition-colors hover:bg-surface-sunken',
                focusRing
              )}
            >
              <span className="truncate text-sm font-semibold text-fg">
                {a.name || 'Bez nazwy'}
              </span>
              <span className="flex min-w-0 items-center gap-2 text-xs text-fg-subtle">
                <Swatch color={inkFor(a.space_id).color} />
                <span className="truncate">{a.space_name}</span>
                <span className="ml-auto shrink-0">{relativeDay(a.updated_at, now)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
