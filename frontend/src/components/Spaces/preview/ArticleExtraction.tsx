import { useState } from 'react'
import { ChevronDownIcon, LockIcon, PlusIcon, SlidersHorizontalIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { focusRing, Swatch, Tooltip } from '@/components/deck'
import { reveal } from '@/design/motion'
import { inkFor } from '@/design/inks'
import { useExtractionSettings } from '@/hooks/useSpaces'
import { cn } from '@/lib/utils'
import type { ArticleDetail } from '@/types'
import { extractedWithOtherSettings } from '../header/extractionPreview'
import { formatDate, typeName } from '../spaceText'

const term = 'text-fg-subtle'
const OPEN_NOTE = 'Etykiety były podpowiedzią: model mógł dodać też własne typy.'
const STRICT_NOTE = 'Etykiety były ścisłe: byty spoza nich pominięto.'

export function ArticleExtraction({
  spaceId,
  article,
  defaultOpen = false,
}: {
  spaceId: string
  article: ArticleDetail
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const current = useExtractionSettings(spaceId).data
  const { extraction_preset: preset, extraction_labels: labels } = article
  const strict = article.extraction_strict_labels ?? false
  if (!labels) return null

  const mode = preset ? (current?.presets.find((p) => p.key === preset)?.name ?? preset) : 'Ogólny'
  const outdated = current && extractedWithOtherSettings(article, current)

  return (
    <section aria-label="Ustawienia ekstrakcji" className="text-xs">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex w-full items-center gap-2 py-1 text-left text-fg-muted hover:text-fg',
          focusRing
        )}
      >
        <SlidersHorizontalIcon aria-hidden className="size-3.5 shrink-0" />
        <span className="min-w-0 flex-1 font-semibold">Zastosowane ustawienia ekstrakcji</span>
        <ChevronDownIcon
          aria-hidden
          className={cn(
            'ml-auto size-3.5 shrink-0 transition-transform spring-quick',
            open && 'rotate-180'
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div {...reveal} className="overflow-hidden">
            <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2 border border-line-soft bg-surface p-3">
              {article.processed_at && (
                <>
                  <dt className={term}>Wyodrębniono</dt>
                  <dd className="text-fg-soft">{formatDate(article.processed_at)}</dd>
                </>
              )}
              <dt className={term}>Tryb</dt>
              <dd className="font-semibold text-fg">{mode}</dd>
              <dt className={term}>Etykiety</dt>
              <dd>
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {labels.map((label) => (
                    <li key={label} className="inline-flex items-center gap-1.5 text-fg-soft">
                      <Swatch color={inkFor(label).color} className="size-2" />
                      {typeName(label)}
                    </li>
                  ))}
                  <li>
                    <Tooltip content={strict ? STRICT_NOTE : OPEN_NOTE}>
                      <span
                        tabIndex={0}
                        className={cn(
                          'inline-flex cursor-help items-center gap-1 border border-dashed border-line px-1.5 text-fg-subtle',
                          focusRing
                        )}
                      >
                        {strict ? (
                          <LockIcon aria-hidden className="size-3" />
                        ) : (
                          <PlusIcon aria-hidden className="size-3" />
                        )}
                        {strict ? 'tylko te' : 'inne'}
                      </span>
                    </Tooltip>
                  </li>
                </ul>
              </dd>
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
      {outdated && (
        <p className="mt-2 border-l-2 border-(--ink-ochre) pl-3 text-fg-muted">
          Przestrzeń ma teraz inne ustawienia. Artykuł przejmie je po ponownym przetworzeniu.
        </p>
      )}
    </section>
  )
}
