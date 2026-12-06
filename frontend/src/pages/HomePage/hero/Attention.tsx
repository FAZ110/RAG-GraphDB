import {
  ArrowRightIcon,
  BookOpenTextIcon,
  CheckIcon,
  CopyIcon,
  RotateCwIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ARTICLE_FORMS } from '@/components/Spaces/spaceText'
import { useRetryArticles } from '@/hooks/useBatches'
import { cn } from '@/lib/utils'
import type { SpaceWork } from '../useSpaceWork'
import { counted } from './story'

const DUPLICATE_FORMS = {
  one: 'potencjalny duplikat',
  few: 'potencjalne duplikaty',
  many: 'potencjalnych duplikatów',
}
const LEAD = 'ml-auto size-4 shrink-0 text-fg-subtle spring-quick group-hover:text-fg-inverse'
const TILE = 'flex w-full items-center gap-2.5 px-8 py-4 min-[1440px]:gap-2 min-[1440px]:px-4'
const PRESSABLE_TILE = cn(
  TILE,
  'group transition-colors duration-150 hover:bg-fg-hover focus-visible:bg-fg-hover focus-visible:outline-none'
)

interface ItemProps {
  icon: ReactNode
  alarm?: boolean
  to?: string
  progress?: number
  onAction?: () => void
  busy?: boolean
  children: ReactNode
}

function Item({ icon, alarm, to, progress, onAction, busy, children }: ItemProps) {
  const body = (
    <>
      <span
        className={cn(
          'shrink-0 [&_svg]:size-4',
          alarm ? 'text-danger-line' : 'text-fg-inverse-muted'
        )}
      >
        {icon}
      </span>
      <span className="text-sm whitespace-nowrap text-fg-inverse">{children}</span>
      {onAction && (
        <RotateCwIcon
          className={cn(
            LEAD,
            busy ? 'animate-spin' : 'transition-[color,rotate] group-hover:rotate-45'
          )}
        />
      )}
      {to && (
        <ArrowRightIcon
          className={cn(LEAD, 'transition-[color,translate] group-hover:translate-x-0.5')}
        />
      )}
      {progress !== undefined && (
        <span aria-hidden="true" className="absolute inset-x-0 -top-px h-0.5">
          <span
            className="block h-full bg-fg-inverse-muted transition-[width] spring-panel"
            style={{ width: `${progress * 100}%` }}
          />
        </span>
      )}
    </>
  )
  return (
    <li className="relative flex min-w-0 min-[1440px]:flex-1 min-[1440px]:basis-0">
      {to ? (
        <Link to={to} className={PRESSABLE_TILE}>
          {body}
        </Link>
      ) : onAction ? (
        <button
          type="button"
          onClick={onAction}
          disabled={busy}
          aria-busy={busy}
          className={cn(PRESSABLE_TILE, 'text-left disabled:cursor-progress')}
        >
          {body}
        </button>
      ) : (
        <span className={TILE}>{body}</span>
      )}
    </li>
  )
}

export function Attention({ spaceId, work }: { spaceId: string; work: SpaceWork }) {
  const failed = work.failedIds.length
  const retry = useRetryArticles(spaceId)
  const articles = `/spaces/${spaceId}`
  return (
    <ul
      aria-label="Stan przestrzeni"
      className="flex flex-col divide-y divide-fg-soft border-t border-fg-soft min-[1440px]:flex-row min-[1440px]:divide-x min-[1440px]:divide-y-0 min-[1440px]:[&>li:first-child>*]:pl-8"
    >
      {work.reading && (
        <Item
          icon={<BookOpenTextIcon />}
          to={articles}
          progress={work.reading.done / Math.max(1, work.reading.total)}
        >
          Przeczytano {work.reading.done} z {work.reading.total}
        </Item>
      )}
      {failed === 0 && work.duplicates === 0 && (
        <Item icon={<CheckIcon />}>Brak błędów i duplikatów</Item>
      )}
      {work.duplicates > 0 && (
        <Item icon={<CopyIcon />} to={`/graph/${spaceId}?duplicates`}>
          {counted(work.duplicates, DUPLICATE_FORMS)}
        </Item>
      )}
      {failed > 0 && (
        <Item
          alarm
          icon={<TriangleAlertIcon />}
          onAction={() => retry.mutate(work.failedIds)}
          busy={retry.isPending}
        >
          {retry.isPending
            ? `Ponawiam ${counted(failed, ARTICLE_FORMS)}…`
            : retry.error
              ? 'Nie udało się ponowić, spróbuj jeszcze raz'
              : `${counted(failed, ARTICLE_FORMS)} do ponowienia`}
        </Item>
      )}
    </ul>
  )
}
