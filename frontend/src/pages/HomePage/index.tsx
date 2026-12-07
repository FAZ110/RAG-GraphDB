import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button, EmptyState, ErrorNote } from '@/components/deck'
import { useCurrentSpace } from '@/components/nav/useCurrentSpace'
import { SPACES_QUERY_KEY } from '@/hooks/useSpaces'
import { fetchAllAnalyses } from '@/services/analyses'
import { fetchHome } from '@/services/home'
import { PAGE_FRAME } from './frame'
import { Hero } from './hero/Hero'
import { HomeSkeleton } from './HomeSkeleton'
import { RecentAnalyses } from './RecentAnalyses'
import { SpaceList } from './spaces/SpaceList'

export function HomePage() {
  const { space, spaces } = useCurrentSpace()
  const home = useQuery({ queryKey: [...SPACES_QUERY_KEY, 'home'], queryFn: fetchHome })
  const analyses = useQuery({ queryKey: ['analyses', 'all'], queryFn: fetchAllAnalyses })

  if (home.error) return <ErrorNote>{home.error.message}</ErrorNote>
  if (!home.data) return <HomeSkeleton />
  if (!space) {
    return (
      <EmptyState
        title="Zacznij od przestrzeni"
        className="mx-auto mt-10 min-h-80 max-w-6xl"
        action={
          <Button asChild variant="primary">
            <Link to="/spaces">Utwórz przestrzeń</Link>
          </Button>
        }
      >
        Przestrzeń zbiera artykuły, z których model wydobywa encje i powiązania. Tu zobaczysz potem,
        co się w niej zmieniło i co czeka na przejrzenie.
      </EmptyState>
    )
  }

  const { since, recent_spaces, failed } = home.data
  const recentAnalyses = (analyses.data ?? []).toSorted((a, b) =>
    b.updated_at.localeCompare(a.updated_at)
  )
  return (
    <div className={PAGE_FRAME}>
      <Hero key={space.id} space={space} since={since} failed={failed} />
      <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_clamp(17rem,24vw,22rem)] lg:gap-8">
        <SpaceList
          spaces={spaces}
          recent={recent_spaces}
          chosenId={space.id}
          analyses={recentAnalyses}
          failed={failed}
        />
        <RecentAnalyses analyses={recentAnalyses} />
      </div>
    </div>
  )
}
