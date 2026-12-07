import { useQuery } from '@tanstack/react-query'
import { duplicatesKey } from '@/components/graph-map/useDuplicates'
import { useRunningBatches } from '@/hooks/useBatches'
import { fetchDuplicates } from '@/services/api'
import type { FailedArticles } from '@/types/home'

export interface SpaceWork {
  reading: { done: number; total: number } | null
  failedIds: string[]
  duplicates: number
}

export function useSpaceWork(spaceId: string, failed: FailedArticles[]): SpaceWork {
  const batches = (useRunningBatches().data ?? []).filter((b) => b.space_id === spaceId)
  const duplicates = useQuery({
    queryKey: duplicatesKey(spaceId),
    queryFn: () => fetchDuplicates(spaceId),
  })
  const reading =
    batches.length === 0
      ? null
      : {
          done: batches.reduce((sum, b) => sum + b.ok + b.error, 0),
          total: batches.reduce((sum, b) => sum + b.total, 0),
        }
  return {
    reading,
    failedIds: failed.find((f) => f.space_id === spaceId)?.article_ids ?? [],
    duplicates: duplicates.data?.length ?? 0,
  }
}
