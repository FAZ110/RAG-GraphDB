import { ChevronDownIcon, HouseIcon, LayersIcon, NetworkIcon, ScanSearchIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { focusRing } from '@/components/deck'
import { SpaceMark } from '@/components/nav/SpaceMark'
import { rememberSpace } from '@/components/Spaces/choice/spaceChoice'
import { reveal } from '@/design/motion'
import { cn } from '@/lib/utils'
import type { Space } from '@/types'
import type { AnalysisListItem } from '@/types/analysis'
import type { FailedArticles } from '@/types/home'
import { useSpaceWork } from '../useSpaceWork'
import { SpaceState } from './SpaceState'
import { ARTICLES_COLUMN, ROW_GRID, STATE_COLUMN } from './grid'

const FIGURE = 'text-right font-semibold text-fg tabular-nums'

const ACTION = cn(
  'inline-flex items-center gap-2 text-fg-soft transition-colors hover:text-fg [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-subtle',
  focusRing
)

interface Props {
  space: Space
  lastUsed: string | null
  chosen: boolean
  analysis: AnalysisListItem | undefined
  failed: FailedArticles[]
}

export function SpaceRow({ space, lastUsed, chosen, analysis, failed }: Props) {
  const work = useSpaceWork(space.id, failed)
  const [open, setOpen] = useState(false)
  const panel = useId()
  return (
    <div className={cn('border-b border-line-soft', chosen && 'bg-surface-sunken')}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className={cn(
          ROW_GRID,
          'w-full py-4 text-left transition-colors hover:bg-surface-sunken',
          focusRing
        )}
      >
        <SpaceMark space={space} />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-fg">{space.name}</span>
          <span className="block text-xs text-fg-subtle">
            {lastUsed ? `Używana ${lastUsed}` : 'Jeszcze nieużywana'}
          </span>
        </span>
        <span className={cn(ARTICLES_COLUMN, FIGURE)}>
          {space.article_count.toLocaleString('pl-PL')}
        </span>
        <span className={FIGURE}>{space.entity_count.toLocaleString('pl-PL')}</span>
        <span className={STATE_COLUMN}>
          <SpaceState work={work} articles={space.article_count} />
        </span>
        <ChevronDownIcon
          className={cn(
            'size-4 text-fg-faint transition-transform spring-quick',
            open && 'rotate-180'
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={panel} {...reveal} className="overflow-hidden">
            <div className={ROW_GRID}>
              <div className="col-[2/-1] overflow-hidden border-t border-line-soft py-3.5">
                <ul className="-ml-[calc(1rem+1px)] flex flex-wrap items-center gap-y-2 text-sm [&>li]:border-l [&>li]:border-line [&>li]:px-4">
                  {analysis && (
                    <li>
                      <Link to={`/analyses/${space.id}/${analysis.id}`} className={ACTION}>
                        <ScanSearchIcon />
                        Ostatnia analiza:{' '}
                        <span className="font-semibold text-fg">
                          {analysis.name || 'Bez nazwy'}
                        </span>
                      </Link>
                    </li>
                  )}
                  <li>
                    <Link to={`/graph/${space.id}`} className={ACTION}>
                      <NetworkIcon />
                      Zobacz graf
                    </Link>
                  </li>
                  <li>
                    <Link to={`/spaces/${space.id}`} className={ACTION}>
                      <LayersIcon />
                      Szczegóły przestrzeni
                    </Link>
                  </li>
                  {!chosen && (
                    <li>
                      <button
                        type="button"
                        onClick={() => rememberSpace(space.id)}
                        className={ACTION}
                      >
                        <HouseIcon />
                        Przełącz na tę przestrzeń
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
