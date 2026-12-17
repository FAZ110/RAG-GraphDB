import {
  CopyIcon,
  MicroscopeIcon,
  PlusIcon,
  SquareDashedMousePointerIcon,
  Wand2Icon,
  WaypointsIcon,
  XIcon,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { Link, useNavigate } from 'react-router-dom'
import { Button, EmptyState, ErrorNote, IconButton } from '@/components/deck'
import { CHROME_INSET } from '@/components/Analysis/layout'
import { Dock } from '@/components/Analysis/dock/Dock'
import { DockSearch } from '@/components/Analysis/dock/DockSearch'
import { ToolButton } from '@/components/Analysis/dock/ToolButton'
import { SearchBrowser } from '@/components/Analysis/dock/SearchBrowser'
import { useDockSearch } from '@/components/Analysis/dock/useDockSearch'
import type { SearchHit } from '@/components/Analysis/dock/searchResults'
import { LayersPanel } from '@/components/Analysis/panels/LayersPanel'
import { QueryHost } from '@/components/Analysis/query/QueryHost'
import type { QueryAnswer, QueryHostHandle } from '@/components/Analysis/query/QueryHost'
import { useEditorKeys } from '@/components/Analysis/useEditorKeys'
import { relationName } from '@/components/canvas/relationName'
import type { Insets } from '@/components/canvas/types'
import { DuplicatesModal } from './DuplicatesModal'
import { NodeCreateModal } from './EditForms'
import { useDuplicates } from './useDuplicates'
import { ArticlePreview } from '@/components/Spaces/preview/ArticlePreview'
import { ENTITY_FORMS, pluralForm } from '@/components/Spaces/spaceText'
import { WindowLayer } from '@/components/workspace/WindowLayer'
import { inkFor, inkTint } from '@/design/inks'
import { staggerDelay } from '@/design/motion'
import { downloadGraphml } from '@/lib/graphml'
import { cn } from '@/lib/utils'
import { fetchArticle, fetchNeighbours } from '@/services/api'
import type { OverviewResponse, Space } from '@/types'
import type { LabelCount, RelationGroup } from '@/types/analysis'
import { EdgeInspector } from './EdgeInspector'
import { GraphMap } from './GraphMap'
import { MapBar } from './MapBar'
import { MapInspector } from './MapInspector'
import { MapPickBar } from './MapPickBar'
import { StatsPanel } from './stats/StatsPanel'
import type { ColorBy, MapHandle, PickKind } from './types'
import { mergeChunk } from './overviewEdits'
import { answerOnMap } from './queryAnswer'
import { overviewKey, useGraphOverview } from './useGraphOverview'
import { useMapEdits } from './useMapEdits'

// Gephi sizes nodes in layout units (20 by default) and the map's layout sets neighbours ~12 apart.
// shortcut: one factor tuned on spaces of 100-500 entities, measure neighbour spacing if a
// map of another size comes out cramped or sparse.
const GEPHI_SPREAD = 8
const NONE: ReadonlySet<string> = new Set()
const REVEAL_NEIGHBOURS = 50
const MAX_FRAGMENT = 300

const without = (set: ReadonlySet<string>, item: string | undefined) => {
  if (!item || !set.has(item)) return set
  const next = new Set(set)
  next.delete(item)
  return next
}

interface Props {
  space: Space
  spaces: Space[]
  focus: string | null
  ask: boolean
  onAsked: () => void
  reviewDuplicates?: boolean
}

export function SpaceMap({ space, spaces, focus, ask, onAsked, reviewDuplicates }: Props) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const overview = useGraphOverview(space.id)
  const data = overview.data
  const map = useRef<MapHandle>(null)
  const search = useRef<HTMLInputElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const left = useRef<HTMLDivElement>(null)
  const right = useRef<HTMLDivElement>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const pendingFocus = useRef(focus)
  const laidOut = useRef(false)
  const fitted = useRef(false)
  const [colorBy, setColorBy] = useState<ColorBy>('type')
  const [hidden, setHidden] = useState<ReadonlySet<string>>(NONE)
  const [highlighted, setHighlightedIds] = useState<ReadonlySet<string>>(NONE)
  const [relation, setRelation] = useState<string | null>(null)
  const setHighlighted = (ids: ReadonlySet<string>) => {
    setHighlightedIds(ids)
    setRelation(null)
  }
  const [selectedId, setSelectedId] = useState<string | null>(focus)
  const [layingOut, setLayingOut] = useState(false)
  const [article, setArticle] = useState<{ id: string; focusId: string | null } | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [pick, setPick] = useState<{ kind: PickKind; from: string; to: string | null } | null>(null)
  const [creating, setCreating] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)
  const [boxing, setBoxing] = useState(false)
  const queryHost = useRef<QueryHostHandle>(null)
  const [queryOpen, setQueryOpen] = useState(false)
  const edits = useMapEdits(space.id)
  const duplicates = useDuplicates(space.id, reviewDuplicates)

  const kindOf = useMemo(() => new Map(data?.nodes.map((n) => [n.id, n.label])), [data])
  const relations = useMemo(() => {
    const counts = new Map<string, number>()
    for (const e of data?.edges ?? []) counts.set(e.type, (counts.get(e.type) ?? 0) + 1)
    return [...counts].map(([type, count]) => ({ type, count }))
  }, [data])
  const nameOf = useMemo(() => new Map(data?.nodes.map((n) => [n.id, n.name || n.id])), [data])
  const named = (id: string) => ({ id, name: nameOf.get(id) ?? id })
  const kinds: LabelCount[] = useMemo(() => {
    const counts = new Map<string, number>()
    for (const label of kindOf.values()) counts.set(label, (counts.get(label) ?? 0) + 1)
    return [...counts]
      .map(([label, count]) => ({ label, count }))
      .toSorted((a, b) => b.count - a.count)
  }, [kindOf])

  const insets = (): Insets => {
    const box = frame.current!.getBoundingClientRect()
    const rect = (el: HTMLElement | null) => el?.getBoundingClientRect()
    const bar = rect(top.current) ?? box
    const shown = (el: HTMLElement | null) => (rect(el)?.width ? rect(el)! : null)
    const dock = rect(bottom.current)
    const dockOnTop = dock && dock.top < (box.top + box.bottom) / 2
    return {
      top: (dockOnTop ? dock.bottom : bar.bottom) - box.top,
      right: box.right - (shown(right.current)?.left ?? bar.right),
      bottom: dock && !dockOnTop ? box.bottom - dock.top : 0,
      left: (shown(left.current)?.right ?? bar.left) - box.left,
    }
  }

  const select = (id: string | null) => {
    setSelectedId(id)
    setSelectedEdgeId(null)
    if (id) setHidden((h) => without(h, kindOf.get(id)))
  }
  const focusSoon = (id: string) =>
    requestAnimationFrame(() => requestAnimationFrame(() => map.current?.focus(id)))
  const show = (id: string) => {
    select(id)
    setHighlighted(NONE)
    focusSoon(id)
  }
  const pullIn = (id: string) =>
    fetchNeighbours(space.id, id, REVEAL_NEIGHBOURS)
      .then((chunk) => {
        queryClient.setQueryData<OverviewResponse>(
          overviewKey(space.id),
          (current) =>
            current &&
            mergeChunk(current, { nodes: [chunk.root, ...chunk.nodes], edges: chunk.edges })
        )
        setHidden((h) => without(h, chunk.root.label))
        show(id)
      })
      .catch((error: Error) => toast.error(error.message))
  const reveal = (id: string) => (kindOf.has(id) ? show(id) : void pullIn(id))
  const clear = () => {
    setSelectedId(null)
    setSelectedEdgeId(null)
    setHighlighted(NONE)
  }
  const startPick = (kind: PickKind, from: string) => {
    edits.merge.reset()
    edits.addEdge.reset()
    setHighlighted(NONE)
    setPick({ kind, from, to: null })
  }
  const endPick = (selectId?: string) => {
    setPick(null)
    setHighlighted(NONE)
    if (selectId) select(selectId)
  }
  const pickOn = (id: string | null) => {
    if (!pick || pick.to || !id || id === pick.from) return
    setPick({ ...pick, to: id })
    setHighlighted(new Set([pick.from, id]))
  }

  const [lastFocus, setLastFocus] = useState(focus)
  if (focus !== lastFocus) {
    setLastFocus(focus)
    if (focus) setSelectedId(focus)
  }
  useEffect(() => {
    if (!focus) return
    if (laidOut.current) focusSoon(focus)
    else pendingFocus.current = focus
  }, [focus])
  const revealFocus = useEffectEvent((id: string) => {
    if (!kindOf.has(id)) void pullIn(id)
  })
  useEffect(() => {
    if (focus && overview.isSuccess) revealFocus(focus)
  }, [focus, overview.isSuccess])

  const onLayout = (running: boolean, interrupted = false) => {
    setLayingOut(running)
    laidOut.current = !running
    if (running) return
    if (interrupted) {
      fitted.current = true
      pendingFocus.current = null
      return
    }
    if (pendingFocus.current) focusSoon(pendingFocus.current)
    else if (!fitted.current) map.current?.fit()
    pendingFocus.current = null
    fitted.current = true
  }

  const tidy = () => {
    if ((data?.nodes.length ?? 0) < 2) return
    fitted.current = false
    map.current?.tidy()
  }

  const showGroup = (nodeId: string, group: RelationGroup) => {
    const ids = new Set([nodeId])
    for (const e of data?.edges ?? []) {
      if (e.type !== group.type) continue
      const other =
        group.direction === 'out'
          ? e.source === nodeId
            ? e.target
            : null
          : e.target === nodeId
            ? e.source
            : null
      if (other && kindOf.get(other) === group.label) ids.add(other)
    }
    setHighlighted(ids)
  }

  const browse = useDockSearch(
    space.id,
    () => false,
    () => 0,
    (hit: SearchHit) => {
      if (hit.kind === 'entity') return reveal(hit.id)
      if (hit.kind === 'type') {
        setSelectedId(null)
        setHidden((h) => without(h, hit.id))
        return setHighlighted(
          new Set(data?.nodes.filter((n) => n.label === hit.id).map((n) => n.id))
        )
      }
      if (hit.kind === 'relation') {
        const ends = new Set(
          data?.edges.filter((e) => e.type === hit.id).flatMap((e) => [e.source, e.target])
        )
        setSelectedId(null)
        setSelectedEdgeId(null)
        const kinds = new Set([...ends].map((id) => kindOf.get(id)))
        setHidden((h) => new Set([...h].filter((kind) => !kinds.has(kind))))
        setHighlightedIds(ends)
        return setRelation(hit.id)
      }
      void fetchArticle(space.id, hit.id).then((a) => {
        const ids = a.entities.map((e) => e.id).filter((id) => kindOf.has(id))
        setSelectedId(null)
        setHighlighted(new Set(ids))
        if (ids[0]) focusSoon(ids[0])
      })
    },
    relations
  )

  const openQuery = () => {
    const node = selectedId ? data?.nodes.find((n) => n.id === selectedId) : undefined
    queryHost.current?.toggle(node ? [{ ...node, properties: {} }] : [])
  }
  const showAnswer = (answer: QueryAnswer) => {
    const { ids, focus: first, chunk } = answerOnMap(answer)
    queryClient.setQueryData<OverviewResponse>(
      overviewKey(space.id),
      (current) => current && mergeChunk(current, chunk)
    )
    const labels = new Set(chunk.nodes.map((n) => n.label))
    setHidden((h) => new Set([...h].filter((kind) => !labels.has(kind))))
    setSelectedId(null)
    setSelectedEdgeId(null)
    setHighlighted(ids)
    if (first) focusSoon(first)
  }
  const latestShow = useRef(showAnswer)
  useLayoutEffect(() => {
    latestShow.current = showAnswer
  })
  const onQueryShow = useCallback((answer: QueryAnswer) => latestShow.current(answer), [])
  const onQueryArticle = useCallback((id: string) => setArticle({ id, focusId: null }), [])
  const askNow = useEffectEvent(() => {
    queryHost.current?.open([])
    onAsked()
  })
  useEffect(() => {
    if (ask) askNow()
  }, [ask])

  useEditorKeys((key) => {
    if (queryOpen) return false
    if (key === 'query') return openQuery()
    if (key === 'search') return search.current?.focus()
    if (key === 'fit') return map.current?.fit()
    if (key === 'tidy') return tidy()
    if (key === 'escape') {
      if (pick) return endPick()
      if (boxing) return setBoxing(false)
      if (!selectedId && !selectedEdgeId && !highlighted.size) return false
      return clear()
    }
    return false
  })

  const analyse = () => {
    const ids = [...highlighted].slice(0, MAX_FRAGMENT)
    if (highlighted.size > MAX_FRAGMENT)
      toast(`Do analizy trafia pierwsze ${MAX_FRAGMENT} z ${highlighted.size} encji`)
    navigate(`/analyses/${space.id}/new`, {
      state: { fragment: map.current?.positions(ids) ?? [] },
    })
  }

  const relationCount = (type: string) => relations.find((r) => r.type === type)?.count ?? 0

  const bar = pick
    ? {
        key: 'pick',
        content: (
          <MapPickBar
            kind={pick.kind}
            from={named(pick.from)}
            to={pick.to ? named(pick.to) : null}
            pending={pick.kind === 'merge' ? edits.merge.isPending : edits.addEdge.isPending}
            error={
              (pick.kind === 'merge' ? edits.merge.error : edits.addEdge.error)?.message ?? null
            }
            onConfirm={(type) => {
              const { from, to } = pick
              if (!to) return
              if (pick.kind === 'merge')
                edits.merge.mutate({ keepId: to, mergeId: from }, { onSuccess: () => endPick(to) })
              else
                edits.addEdge.mutate(
                  { source: from, target: to, type: type! },
                  { onSuccess: () => endPick(from) }
                )
            }}
            onSwap={() => pick.to && setPick({ ...pick, from: pick.to, to: pick.from })}
            onCancel={() => endPick()}
          />
        ),
      }
    : browse.open
      ? {
          key: 'search',
          content: <SearchBrowser search={browse} addedToggle={false} pickLabel="pokaż" />,
        }
      : highlighted.size
        ? {
            key: 'highlight',
            content: (
              <div className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="text-fg-muted">
                  {relation
                    ? `Wyróżniono relacje „${relationName(relation)}”: ${relationCount(relation)}`
                    : `Wyróżniono ${highlighted.size} ${pluralForm(highlighted.size, ENTITY_FORMS)}`}
                </span>
                <span className="flex items-center gap-1">
                  <Button size="sm" variant="primary" onClick={analyse}>
                    <MicroscopeIcon />
                    Analizuj
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setHighlighted(NONE)}>
                    <XIcon />
                    Wyczyść
                  </Button>
                </span>
              </div>
            ),
          }
        : null

  const empty = data && data.nodes.length === 0
  const exportGraph = ({ nodes, edges, total_nodes }: OverviewResponse) => {
    // Where the map has laid them out; sigma already counts y upwards, as Gephi does.
    const at = new Map(map.current?.positions(nodes.map((n) => n.id)).map((p) => [p.id, p]))
    const spot = (id: string) => {
      const p = at.get(id)
      return p ? { x: p.x * GEPHI_SPREAD, y: p.y * GEPHI_SPREAD } : {}
    }
    downloadGraphml(
      space.name,
      nodes.map((n) => ({ ...n, ...spot(n.id) })),
      edges
    )
    if (total_nodes > nodes.length)
      toast(`Wyeksportowano ${nodes.length} z ${total_nodes} encji, te widoczne na mapie`)
  }
  const selectedEdge = data?.edges.find((e) => e.id === selectedEdgeId) ?? null

  return createPortal(
    <div
      ref={frame}
      style={{ ['--paper-dot' as string]: inkTint(inkFor(space.id), 14) }}
      className="fixed inset-x-0 top-15 bottom-0 z-0 overflow-hidden bg-page sm:top-0"
    >
      {data && !empty && (
        <div className="absolute inset-0">
          <GraphMap
            ref={map}
            data={data}
            colorBy={colorBy}
            hiddenKinds={hidden}
            highlighted={highlighted}
            highlightedRelation={relation}
            selectedId={selectedId}
            selectedEdgeId={selectedEdgeId}
            onSelect={(id) => {
              if (pick) return pickOn(id)
              select(id)
              if (!id) setHighlighted(NONE)
            }}
            onSelectEdge={(id) => {
              if (pick) return
              setSelectedId(null)
              setSelectedEdgeId(id)
            }}
            boxing={boxing && !pick}
            onBoxSelect={(ids) => {
              setBoxing(false)
              setSelectedId(null)
              setSelectedEdgeId(null)
              setHighlighted(new Set(ids))
            }}
            onLayout={onLayout}
            insets={insets}
          />
        </div>
      )}

      <div className={cn('pointer-events-none absolute inset-0 flex flex-col gap-3', CHROME_INSET)}>
        <div ref={top} style={{ animationDelay: `${staggerDelay(0)}s` }} className="deck-land">
          <MapBar
            spaces={spaces}
            spaceId={space.id}
            onSpace={(id) => navigate(`/graph/${id}`)}
            nodes={data?.nodes.length ?? 0}
            edges={data?.edges.length ?? 0}
            total={data?.total_nodes ?? 0}
            layingOut={layingOut}
            colorBy={colorBy}
            onColorBy={setColorBy}
            statsOpen={statsOpen}
            onStats={() => setStatsOpen((open) => !open)}
            onZoom={(f) => map.current?.zoomBy(f)}
            onFit={() => map.current?.fit()}
            onExport={data && !empty ? () => exportGraph(data) : undefined}
          />
        </div>

        {overview.error && (
          <ErrorNote className="pointer-events-auto self-start">{overview.error.message}</ErrorNote>
        )}
        {overview.isPending && (
          <p className="self-center pt-24 text-sm text-fg-subtle">Wczytuję graf przestrzeni…</p>
        )}
        {empty && (
          <EmptyState
            title="Ta przestrzeń nie ma jeszcze grafu"
            className="pointer-events-auto mx-auto mt-16 max-w-md bg-surface"
            action={
              <Button asChild variant="primary" size="sm">
                <Link to={`/spaces/${space.id}`}>Dodaj artykuły</Link>
              </Button>
            }
          >
            Graf powstaje z encji i powiązań wyekstrahowanych z artykułów przestrzeni.
          </EmptyState>
        )}

        <WindowLayer
          leftRef={left}
          rightRef={right}
          style={{ animationDelay: `${staggerDelay(2)}s` }}
          className="deck-land hidden min-h-0 flex-1 md:block"
          windows={[
            {
              id: 'map-legend',
              side: 'left',
              width: 224,
              content:
                kinds.length > 0 ? (
                  <LayersPanel
                    types={kinds}
                    total={data?.nodes.length ?? 0}
                    hidden={hidden}
                    onToggle={(label) => {
                      const next = new Set(hidden)
                      if (!next.delete(label)) next.add(label)
                      setHidden(next)
                    }}
                    onSelectType={(label) => {
                      setSelectedId(null)
                      setHighlighted(
                        new Set(data?.nodes.filter((n) => n.label === label).map((n) => n.id))
                      )
                    }}
                  />
                ) : null,
            },
            {
              id: 'map-stats',
              side: 'left',
              width: 260,
              content:
                statsOpen && data && data.nodes.length > 0 ? (
                  <StatsPanel data={data} onShow={show} onClose={() => setStatsOpen(false)} />
                ) : null,
            },
            {
              id: 'map-inspector',
              side: 'right',
              width: 320,
              content: selectedEdge ? (
                <EdgeInspector
                  key={selectedEdge.id}
                  spaceId={space.id}
                  edge={{
                    id: selectedEdge.id,
                    type: selectedEdge.type,
                    source: named(selectedEdge.source).name,
                    target: named(selectedEdge.target).name,
                  }}
                  edits={edits}
                  onReplaced={setSelectedEdgeId}
                  onOpenArticle={(id) => setArticle({ id, focusId: selectedEdge.id })}
                  onClose={() => setSelectedEdgeId(null)}
                />
              ) : (
                selectedId &&
                kindOf.has(selectedId) && (
                  <MapInspector
                    key={selectedId}
                    spaceId={space.id}
                    nodeId={selectedId}
                    edits={edits}
                    onShowGroup={(g) => showGroup(selectedId, g)}
                    onOpenArticle={(id) => setArticle({ id, focusId: selectedId })}
                    onStartPick={(kind) => startPick(kind, selectedId)}
                    onClose={() => setSelectedId(null)}
                  />
                )
              ),
            },
          ]}
        />

        <div
          ref={bottom}
          style={{ animationDelay: `${staggerDelay(1)}s` }}
          className={cn('deck-land relative z-10 flex justify-center', !data && 'hidden')}
        >
          <Dock bar={bar}>
            <DockSearch search={browse} inputRef={search} />
            <span className="mx-1 h-6 w-px bg-line" />
            <IconButton
              variant="ghost"
              size="icon-sm"
              label="Nowa encja"
              onClick={() => {
                edits.addNode.reset()
                setCreating(true)
              }}
            >
              <PlusIcon />
            </IconButton>
            <ToolButton
              label="Uporządkuj wszystko"
              hotkey="L"
              unavailable={(data?.nodes.length ?? 0) > 1 ? undefined : 'Najpierw dodaj encje'}
              onClick={tidy}
            >
              <Wand2Icon />
            </ToolButton>
            <ToolButton
              label="Zaznacz obszar"
              hotkey="Shift + przeciągnij"
              active={boxing}
              onClick={() => setBoxing((on) => !on)}
            >
              <SquareDashedMousePointerIcon />
            </ToolButton>
            <ToolButton
              label="Szukaj po powiązaniach"
              hotkey="Q"
              active={queryOpen}
              unavailable={data?.nodes.length ? undefined : 'Najpierw dodaj encje'}
              onClick={openQuery}
            >
              <WaypointsIcon />
            </ToolButton>
            {duplicates.suggestions.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  edits.merge.reset()
                  duplicates.setOpen(true)
                }}
              >
                <CopyIcon />
                Duplikaty
                <span className="tabular-nums">{duplicates.suggestions.length}</span>
              </Button>
            )}
            {(selectedId || selectedEdgeId || highlighted.size > 0) && (
              <IconButton
                variant="ghost"
                size="icon-sm"
                label="Wyczyść zaznaczenie (Esc)"
                onClick={clear}
              >
                <XIcon />
              </IconButton>
            )}
          </Dock>
        </div>
      </div>

      <NodeCreateModal
        open={creating}
        onOpenChange={setCreating}
        spaceId={space.id}
        pending={edits.addNode.isPending}
        error={edits.addNode.error?.message ?? null}
        onSubmit={(fields) =>
          edits.addNode.mutate(fields, {
            onSuccess: (node) => {
              setCreating(false)
              show(node.id)
            },
          })
        }
        onShowExisting={(id) => {
          setCreating(false)
          show(id)
        }}
      />
      <DuplicatesModal
        open={duplicates.open}
        onOpenChange={duplicates.setOpen}
        spaceId={space.id}
        suggestions={duplicates.suggestions}
        edits={edits}
        onShow={(id) => {
          duplicates.setOpen(false)
          show(id)
        }}
      />
      <QueryHost
        ref={queryHost}
        spaceId={space.id}
        onOpenChange={setQueryOpen}
        onShow={onQueryShow}
        onOpenArticle={onQueryArticle}
      />
      <ArticlePreview
        spaceId={space.id}
        articleId={article?.id ?? null}
        focusId={article?.focusId}
        open={article !== null}
        onOpenChange={(open) => !open && setArticle(null)}
      />
    </div>,
    document.body
  )
}
