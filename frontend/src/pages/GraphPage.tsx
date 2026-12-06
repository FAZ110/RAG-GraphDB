import { useEffect } from 'react'
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Button, EmptyState, ErrorNote } from '@/components/deck'
import { SpaceMap } from '@/components/graph-map/SpaceMap'
import { pickSpace, rememberSpace } from '@/components/Spaces/choice/spaceChoice'
import { useSpaces } from '@/hooks/useSpaces'

export function GraphPage() {
  const { spaceId } = useParams()
  const { search } = useLocation()
  const [params, setParams] = useSearchParams()
  const focus = params.get('focus')
  const ask = params.has('query')
  const reviewDuplicates = params.has('duplicates')
  const spaces = useSpaces()
  const space = spaces.data && pickSpace(spaces.data, spaceId ?? null)

  useEffect(() => {
    if (space) rememberSpace(space.id)
  }, [space])

  if (spaces.error) return <ErrorNote>{spaces.error.message}</ErrorNote>
  if (!spaces.data) return null
  if (!space) {
    return (
      <EmptyState
        title="Nie masz jeszcze żadnej przestrzeni"
        className="min-h-80"
        action={
          <Button asChild variant="primary" size="sm">
            <Link to="/spaces">Utwórz przestrzeń</Link>
          </Button>
        }
      >
        Graf powstaje z artykułów dodanych do przestrzeni.
      </EmptyState>
    )
  }

  return (
    <>
      {space.id !== spaceId && <Navigate to={`/graph/${space.id}${search}`} replace />}
      <SpaceMap
        key={space.id}
        space={space}
        spaces={spaces.data}
        focus={focus}
        ask={ask && space.id === spaceId}
        reviewDuplicates={reviewDuplicates}
        onAsked={() =>
          setParams(
            (p) => {
              p.delete('query')
              return p
            },
            { replace: true }
          )
        }
      />
    </>
  )
}
