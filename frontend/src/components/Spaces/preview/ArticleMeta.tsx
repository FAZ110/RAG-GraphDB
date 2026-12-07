import type { ComponentProps } from 'react'
import { ExternalLinkIcon } from 'lucide-react'
import { focusRing, Swatch } from '@/components/deck'
import { cn } from '@/lib/utils'
import type { ArticleDetail } from '@/types'
import { sourceHost } from '../articles/articleSource'
import { ARTICLE_STATUS } from '../articles/articleStatus'
import { formatDate } from '../spaceText'

interface Props extends ComponentProps<'p'> {
  article: ArticleDetail
}

export function ArticleMeta({ article, className, ...props }: Props) {
  const status = ARTICLE_STATUS[article.status]
  return (
    <p
      className={cn(
        'flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-subtle',
        className
      )}
      {...props}
    >
      {article.status !== 'ok' && (
        <span className="mr-2 inline-flex items-center gap-1.5 border border-line-soft px-1.5 font-semibold text-fg-muted">
          <Swatch color={status.color} />
          {status.label}
        </span>
      )}
      {article.url ? (
        <a
          href={article.url}
          target="_blank"
          rel="noreferrer"
          className={cn(
            'inline-flex items-center gap-1 font-semibold text-fg-soft underline decoration-line underline-offset-4 hover:text-fg hover:decoration-fg',
            focusRing
          )}
        >
          {sourceHost(article.url)}
          <ExternalLinkIcon aria-hidden className="size-3.5" />
        </a>
      ) : (
        <span>Wklejony tekst</span>
      )}
      <span aria-hidden>·</span>
      <span>{formatDate(article.created_at)}</span>
    </p>
  )
}
