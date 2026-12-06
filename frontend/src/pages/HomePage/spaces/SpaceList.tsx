import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { focusRing, surface } from '@/components/deck'
import { cn } from '@/lib/utils'
import type { Space } from '@/types'
import type { AnalysisListItem } from '@/types/analysis'
import type { FailedArticles, RecentSpace } from '@/types/home'
import { relativeDay } from '../relativeDay'
import { ARTICLES_COLUMN, ROW_GRID, STATE_COLUMN } from './grid'
import { SpaceRow } from './SpaceRow'

interface Props {
  spaces: Space[]
  recent: RecentSpace[]
  chosenId: string | undefined
  analyses: AnalysisListItem[]
  failed: FailedArticles[]
}

export function SpaceList({ spaces, recent, chosenId, analyses, failed }: Props) {
  const [now] = useState(() => new Date())
  const used = new Map(recent.map((r, i) => [r.id, { order: i, at: r.last_used }]))
  const ordered = spaces.toSorted(
    (a, b) => (used.get(a.id)?.order ?? Infinity) - (used.get(b.id)?.order ?? Infinity)
  )
  return (
    <section
      aria-labelledby="spaces-title"
      className={cn(surface, '@container flex min-h-0 flex-col')}
    >
      <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
        <h2 id="spaces-title" className="font-semibold text-fg">
          Przestrzenie
        </h2>
        <Link
          to="/spaces?new"
          className={cn(
            'inline-flex items-center gap-1 text-xs text-fg-subtle hover:text-fg [&_svg]:size-3.5',
            focusRing
          )}
        >
          <PlusIcon />
          Nowa przestrzeń
        </Link>
      </header>
      <div
        aria-hidden="true"
        className={cn(
          ROW_GRID,
          'border-b border-line-soft bg-surface-sunken py-2 text-xs text-fg-subtle'
        )}
      >
        <span />
        <span>Nazwa</span>
        <span className={cn(ARTICLES_COLUMN, 'text-right')}>Artykuły</span>
        <span className="text-right">Encje</span>
        <span className={STATE_COLUMN}>Stan</span>
        <span />
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {ordered.map((s) => {
          const at = used.get(s.id)?.at
          return (
            <SpaceRow
              key={s.id}
              space={s}
              lastUsed={at ? relativeDay(at, now) : null}
              chosen={s.id === chosenId}
              analysis={analyses.find((a) => a.space_id === s.id)}
              failed={failed}
            />
          )
        })}
      </div>
    </section>
  )
}
