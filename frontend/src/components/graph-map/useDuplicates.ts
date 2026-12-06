import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { storedValue } from '@/lib/storedValue'
import { SPACES_QUERY_KEY } from '@/hooks/useSpaces'
import { fetchDuplicates } from '@/services/api'

const KEEP = 1000
const seenSuggestions = storedValue<string[]>('atlas:seen-duplicates', [], {
  parse: (raw) => {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []
  },
  format: (ids) => JSON.stringify(ids),
})

export const duplicatesKey = (spaceId: string) => [...SPACES_QUERY_KEY, spaceId, 'duplicates']

export function useDuplicates(spaceId: string, review = false) {
  const { data = [] } = useQuery({
    queryKey: duplicatesKey(spaceId),
    queryFn: () => fetchDuplicates(spaceId),
  })
  const seen = seenSuggestions.useValue()
  const [opened, setOpened] = useState(review)

  const setOpen = (next: boolean) => {
    if (!next) {
      const fresh = data.map((s) => s.id).filter((id) => !seen.includes(id))
      if (fresh.length > 0) seenSuggestions.set([...seen, ...fresh].slice(-KEEP))
    }
    setOpened(next)
  }

  return {
    suggestions: data,
    open: data.length > 0 && (opened || data.some((s) => !seen.includes(s.id))),
    setOpen,
  }
}
