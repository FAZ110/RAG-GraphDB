import { ARTICLE_FORMS } from '@/components/Spaces/spaceText'
import { cn } from '@/lib/utils'
import { counted } from '../hero/story'
import type { SpaceWork } from '../useSpaceWork'

const DUPLICATE_FORMS = { one: 'duplikat', few: 'duplikaty', many: 'duplikatów' }

function State({ marker, children }: { marker: string; children: string }) {
  return (
    <span className="flex items-center justify-end gap-2.5 text-sm whitespace-nowrap text-fg-soft tabular-nums">
      <span className="truncate">{children}</span>
      <span aria-hidden="true" className={cn('size-2 shrink-0', marker)} />
    </span>
  )
}

export function SpaceState({ work, articles }: { work: SpaceWork; articles: number }) {
  if (work.reading) {
    return (
      <State marker="bg-fg motion-safe:animate-pulse">
        {`Czyta ${work.reading.done} z ${work.reading.total}`}
      </State>
    )
  }
  if (work.failedIds.length > 0) {
    return (
      <State marker="bg-danger">
        {`${counted(work.failedIds.length, ARTICLE_FORMS)} z błędem`}
      </State>
    )
  }
  if (work.duplicates > 0) {
    return <State marker="bg-(--ink-ochre)">{counted(work.duplicates, DUPLICATE_FORMS)}</State>
  }
  if (articles === 0) {
    return <State marker="bg-line">Pusta</State>
  }
  return <State marker="bg-status-ok">Gotowe</State>
}
