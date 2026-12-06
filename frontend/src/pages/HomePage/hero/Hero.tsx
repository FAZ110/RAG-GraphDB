import { useQuery } from '@tanstack/react-query'
import { FilePlus2Icon, NetworkIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/deck'
import { AtlasLandmark } from '@/components/nav/AtlasLandmark'
import { SpaceMark } from '@/components/nav/SpaceMark'
import { useAddArticlesClick } from '@/components/Spaces/add/addArticlesContext'
import { SPACES_QUERY_KEY } from '@/hooks/useSpaces'
import { fetchSpacePulse } from '@/services/home'
import type { Space } from '@/types'
import type { FailedArticles } from '@/types/home'
import { useSpaceWork } from '../useSpaceWork'
import { Attention } from './Attention'
import { lastDays } from './days'
import { Headline } from './Headline'
import { changeHeadline, lastVisit } from './story'
import { LIFT, QUIET_BUTTON } from './quietButton'
import { Topo } from './Topo'
import { Totals } from './Totals'

interface Props {
  space: Space
  since: string | null
  failed: FailedArticles[]
}

export function Hero({ space, since, failed }: Props) {
  const [now] = useState(() => new Date())
  const pulse = useQuery({
    queryKey: [...SPACES_QUERY_KEY, space.id, 'pulse', since],
    queryFn: () => fetchSpacePulse(space.id, since),
  }).data
  const work = useSpaceWork(space.id, failed)
  const addArticles = useAddArticlesClick(space.id)
  const grew = (pulse?.new_entities ?? 0) > 0
  const graph = (
    <Link to={`/graph/${space.id}`}>
      <NetworkIcon />
      Otwórz graf
    </Link>
  )
  const upload = (
    <button type="button" onClick={addArticles}>
      <FilePlus2Icon />
      Dodaj artykuły
    </button>
  )

  return (
    <section
      aria-labelledby="hero-title"
      className="relative grid shrink-0 overflow-hidden bg-surface-inverse shadow-[var(--deck-offset-lg)_var(--deck-offset-lg)_0_rgb(15_23_42/0.14)] text-fg-inverse grid-cols-[minmax(0,1fr)] lg:min-h-[clamp(17rem,42dvh,27rem)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
    >
      <div className="flex min-h-0 flex-col">
        <div className="relative isolate flex flex-1 flex-col overflow-hidden px-8 pt-8">
          <Topo />
          <AtlasLandmark
            className="inset-y-[-20%] -right-[18%] -z-10 aspect-square max-lg:hidden [&_svg]:size-full"
            ground="var(--surface-inverse)"
            tint="h-full text-fg-inverse opacity-[0.07]"
          />
          <div className="flex items-center gap-3">
            <SpaceMark space={space} size="sm" />
            <h1 id="hero-title" className="min-w-0 truncate text-heading">
              {space.name}
            </h1>
          </div>
          <div className="flex flex-1 flex-col justify-center py-8">
            <Headline
              title={lastVisit(since, now)}
              story={
                pulse
                  ? changeHeadline(
                      {
                        since,
                        articles: pulse.articles,
                        entities: pulse.entities,
                        newArticles: pulse.new_articles,
                        newEntities: pulse.new_entities,
                        editedAnalyses: pulse.edited_analyses,
                      },
                      now
                    )
                  : null
              }
            />
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="inverse" size="xl" className={LIFT}>
                {grew ? graph : upload}
              </Button>
              <Button asChild variant="inverse-outline" size="xl" className={QUIET_BUTTON}>
                {grew ? upload : graph}
              </Button>
            </div>
          </div>
        </div>
        <Attention spaceId={space.id} work={work} />
      </div>
      <div className="relative min-h-0 border-t border-fg-soft lg:border-t-0 lg:border-l">
        {pulse && <Totals pulse={pulse} days={lastDays(pulse.activity, now)} />}
      </div>
    </section>
  )
}
