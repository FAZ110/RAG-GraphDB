import { DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/deck'
import type { ArticleDetail } from '@/types'
import { ArticleMeta } from './ArticleMeta'

export function ArticleHeader({ article }: { article: ArticleDetail }) {
  return (
    <DrawerHeader className="gap-3 border-b border-line-soft p-8 pr-14">
      <DrawerDescription asChild>
        <ArticleMeta article={article} />
      </DrawerDescription>
      <DrawerTitle className="text-display-lg text-balance text-fg">
        {article.title || article.url || 'Artykuł bez tytułu'}
      </DrawerTitle>
    </DrawerHeader>
  )
}
