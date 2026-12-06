import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Ink } from '@/design/inks'
import type { ArticleDetail, Span } from '@/types'
import { citationOf, relatedTo, sameTarget, spanKey, targetOf } from './citation'
import type { Target } from './citation'

export interface Tint {
  span: Span
  ink: Ink
  level: 'preview' | 'followed' | 'current'
  inferred: boolean
  fragment: number | null
}

const SETTLE_MS = 80

export function useReading(
  article: ArticleDetail,
  focusId: string | null,
  textRef: RefObject<HTMLElement | null>
) {
  const [pointer, setPointer] = useState<Target | null>(null)
  const settling = useRef<number | undefined>(undefined)
  const [pinned, setPinned] = useState<Target | null>(() => targetOf(article, focusId))
  const [at, setAt] = useState(0)
  const [jumps, setJumps] = useState(0)
  const scroll = useRef<'instant' | 'smooth' | 'none'>('instant')
  const pinnedNow = useRef(pinned)

  const followed = useMemo(() => pinned && citationOf(article, pinned), [article, pinned])
  const pointed = useMemo(() => pointer && citationOf(article, pointer), [article, pointer])

  const lit = useMemo(
    () => new Set([...(followed?.names ?? []), ...(pointed?.names ?? [])]),
    [followed, pointed]
  )

  const tints = useMemo(() => {
    const byKey = new Map<string, Tint>()
    if (pointed && !sameTarget(pointer, pinned)) {
      for (const span of pointed.spans) {
        const inferred = pointed.inferred.has(spanKey(span))
        byKey.set(spanKey(span), {
          span,
          ink: pointed.ink,
          level: 'preview',
          inferred,
          fragment: null,
        })
      }
    }
    followed?.spans.forEach((span, i) => {
      const inferred = followed.inferred.has(spanKey(span))
      const level = i === at ? 'current' : 'followed'
      byKey.set(spanKey(span), { span, ink: followed.ink, level, inferred, fragment: i })
    })
    return [...byKey.values()].sort((x, y) => x.span[0] - y.span[0])
  }, [pointed, pointer, followed, pinned, at])

  const related = useMemo(() => relatedTo(article, pinned), [article, pinned])

  useEffect(() => {
    if (!pinned || scroll.current === 'none') {
      scroll.current = 'smooth'
      return
    }
    const text = textRef.current
    const names = citationOf(article, pinned)?.names ?? []
    const target =
      text?.querySelector(`[data-fragment="${at}"]`) ??
      names.map((n) => text?.querySelector(`mark[data-entity="${CSS.escape(n)}"]`)).find(Boolean)
    target?.scrollIntoView({
      block: 'center',
      behavior: scroll.current === 'smooth' ? 'smooth' : 'auto',
    })
    scroll.current = 'smooth'
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinned, at, jumps])

  useEffect(() => () => window.clearTimeout(settling.current), [])

  useEffect(() => {
    pinnedNow.current = pinned
  }, [pinned])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !pinnedNow.current) return
      event.stopPropagation()
      setPinned(null)
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [])

  return {
    pinned,
    at,
    followed,
    lit,
    tints,
    related,
    point(target: Target | null) {
      window.clearTimeout(settling.current)
      if (!target || pointer) setPointer(target)
      else settling.current = window.setTimeout(() => setPointer(target), SETTLE_MS)
    },
    follow(target: Target) {
      const count = citationOf(article, target)?.spans.length ?? 0
      if (sameTarget(target, pinned)) setAt((i) => (count > 0 ? (i + 1) % count : 0))
      else {
        setPinned(target)
        setAt(0)
      }
      setJumps((n) => n + 1)
    },
    followFrom(name: string, position: number) {
      const spans = citationOf(article, { entity: name })?.spans ?? []
      const index = spans.findIndex(([s, e]) => s <= position && position < e)
      scroll.current = 'none'
      setPinned({ entity: name })
      setAt(Math.max(index, 0))
      setJumps((n) => n + 1)
    },
    go(index: number) {
      setAt(index)
      setJumps((n) => n + 1)
    },
    stop() {
      setPinned(null)
    },
  }
}
