import { useMemo, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ErrorNote } from '@/components/deck'
import { leave, move, reveal } from '@/design/motion'
import { cn } from '@/lib/utils'
import type { ArticleDetail } from '@/types'
import { ArticleExtraction } from './ArticleExtraction'
import { ArticleGraphOutline } from './ArticleGraphOutline'
import { ArticleGraphToggle } from './ArticleGraphToggle'
import { ArticleHeader } from './ArticleHeader'
import { ArticleText } from './ArticleText'
import type { EntityMark } from './ArticleText'
import { ARTICLE_COLUMN, useOutlineWidth } from './articleLayout'
import { FragmentNav } from './FragmentNav'
import { useReading } from './useReading'

interface Props {
  spaceId: string
  article: ArticleDetail
  focusId: string | null
  wide: boolean
  revealed: boolean
  onRevealedChange: (revealed: boolean) => void
}

export function ArticleBody({
  spaceId,
  article,
  focusId,
  wide,
  revealed,
  onRevealedChange,
}: Props) {
  const outlineWidth = useOutlineWidth()
  const textRef = useRef<HTMLElement>(null)
  const outlineRef = useRef<HTMLDivElement>(null)
  const reading = useReading(article, focusId, textRef)

  const marks = useMemo(
    () =>
      article.entities
        .flatMap((e): EntityMark[] =>
          e.marks.map(([start, end]) => ({ start, end, name: e.name, label: e.label }))
        )
        .sort((x, y) => x.start - y.start || y.end - x.end),
    [article.entities]
  )
  const fragments = useMemo(() => {
    const counts = new Map<string, number>()
    for (const e of article.entities) counts.set(e.name, (counts.get(e.name) ?? 0) + e.spans.length)
    return counts
  }, [article.entities])

  const extraction = <ArticleExtraction spaceId={spaceId} article={article} />

  const outline = (
    <div ref={outlineRef} onMouseLeave={() => reading.point(null)} className="space-y-6">
      {article.extraction_labels && (
        <div className="border-b border-line-soft pb-4">{extraction}</div>
      )}
      <ArticleGraphOutline
        entities={article.entities}
        relationships={article.relationships}
        fragments={fragments}
        lit={reading.lit}
        followed={reading.pinned}
        related={reading.related}
        onHover={(target) => reading.point(target)}
        onSelect={reading.follow}
      />
    </div>
  )

  const text = (
    <>
      <article ref={textRef} className="px-8 py-8">
        <ArticleText
          content={article.content}
          marks={revealed ? marks : null}
          lit={reading.lit}
          tints={reading.tints}
          onPick={(name, position) => {
            reading.followFrom(name, position)
            if (wide) {
              outlineRef.current
                ?.querySelector(`[data-entity="${CSS.escape(name)}"]`)
                ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
            }
          }}
        />
      </article>
      {reading.followed && (
        <FragmentNav
          key={JSON.stringify(reading.pinned)}
          citation={reading.followed}
          at={reading.at}
          onGo={reading.go}
          onClose={reading.stop}
        />
      )}
    </>
  )

  const toggle = (
    <>
      <ArticleGraphToggle
        entities={article.entities}
        relationships={article.relationships}
        open={revealed}
        onOpenChange={onRevealedChange}
        side={wide ? 'left' : 'below'}
      />
      {article.entities.length === 0 && article.extraction_labels && (
        <div className="border-b border-line-soft bg-surface-sunken px-8 pb-5">
          <ArticleExtraction spaceId={spaceId} article={article} defaultOpen />
        </div>
      )}
    </>
  )

  const error = article.status === 'error' && article.error && (
    <ErrorNote className="mx-8 mt-6">{article.error}</ErrorNote>
  )

  if (!wide) {
    return (
      <>
        <ArticleHeader article={article} />
        {toggle}
        <AnimatePresence initial={false}>
          {revealed && (
            <motion.div
              {...reveal}
              className="shrink-0 overflow-hidden border-b border-line-soft bg-surface-sunken"
            >
              <div className="max-h-[45dvh] overflow-y-auto px-8 py-6">{outline}</div>
            </motion.div>
          )}
        </AnimatePresence>
        {error}
        {text}
      </>
    )
  }

  return (
    <>
      <AnimatePresence initial={false}>
        {revealed && (
          <motion.aside
            aria-label="Encje i powiązania"
            initial={{ width: 0 }}
            animate={{ width: outlineWidth, transition: move.panel }}
            exit={{ width: 0, transition: leave.panel }}
            className="h-full shrink-0 overflow-hidden border-r border-line-soft bg-surface-sunken"
          >
            <div className="h-full overflow-y-auto p-6" style={{ width: outlineWidth }}>
              {outline}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
      <div className={cn(ARTICLE_COLUMN, 'h-full overflow-y-auto')}>
        <ArticleHeader article={article} />
        {toggle}
        {error}
        {text}
      </div>
    </>
  )
}
