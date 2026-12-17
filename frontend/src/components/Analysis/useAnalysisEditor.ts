import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { RefObject } from 'react'
import { tokenValue } from '@/components/canvas/inkColors'
import { freeSpot } from '@/components/canvas/placement'
import { INKS } from '@/design/inks'
import type {
  CanvasEdge,
  CanvasHandle,
  CanvasHighlight,
  CanvasNode,
} from '@/components/canvas/types'
import { downloadGraphml } from '@/lib/graphml'
import { fetchSubgraph, updateAnalysis } from '@/services/analyses'
import type { LoadedEdge, LoadedNode, NodeFields } from '@/types'
import type {
  Analysis,
  EntityField,
  PlacedId,
  Point,
  SourceArticle,
  Viewport,
} from '@/types/analysis'
import { insights } from './insights'
import { candidates, visible } from './proposal/proposal'
import { tidyWay } from './dock/tidyWay'
import { useProposal } from './proposal/useProposal'
import {
  addition,
  changed,
  isLocal,
  lastLabel,
  linking,
  fieldsOf,
  loadedDoc,
  LOCAL,
  localAddition,
  movement,
  override,
  redone,
  removal,
  restore,
  retyping,
  saved,
  settled,
  shownEdges,
  undone,
  unlinking,
  revealing,
} from './state/canvasDoc'
import type { Placed } from './state/canvasDoc'
import { useAutosave } from './state/useAutosave'
import { useCanvasEdges } from './state/useCanvasEdges'
import { fragmentHub, fragmentSpots } from './fragment'
import type { Fragment } from './fragment'

const DEFAULT_NAME = 'Nowa analiza'
const NO_ROUTE: ReadonlySet<string> = new Set()

export type Lens = 'types' | 'groups' | 'brokers' | 'critical'

// The inks run round the colour wheel; stepping 7 of 18 keeps neighbouring groups far apart.
export const groupInk = (index: number) => tokenValue(INKS[(index * 7) % INKS.length].color)
// A broker grows with the share of links through it, from a leaf's size to a hub's and more.
const brokerSize = (share: number) => 13 + 25 * Math.sqrt(share)

const names = (nodes: readonly { name: string }[]) =>
  nodes.length > 2
    ? `${nodes[0].name} i ${nodes.length - 1} innych`
    : nodes.map((n) => n.name).join(', ')

export function useAnalysisEditor(
  spaceId: string,
  initial: Analysis | null,
  canvas: RefObject<CanvasHandle | null>,
  onCreated: (a: Analysis) => void,
  fragment?: Fragment
) {
  const queryClient = useQueryClient()
  const [doc, setDoc] = useState(() =>
    loadedDoc(initial?.entities ?? [], initial?.edges, initial?.hidden_edges)
  )
  const [name, setName] = useState(initial?.name ?? '')
  const [selection, setSelection] = useState<string[]>([])
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [litArticle, setLitArticle] = useState<SourceArticle | null>(null)
  const [litGroup, setLitGroup] = useState<string | null>(null)
  const [litIds, setLitIds] = useState<string[] | null>(null)
  const [lens, setLens] = useState<Lens>('types')
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set())

  const ids = useMemo(() => [...doc.entities.keys()], [doc.entities])
  // Only the graph knows the entities it has; local ones are this analysis's own.
  const graphIds = useMemo(() => ids.filter((id) => !isLocal(id)), [ids])
  // Entities just added, settled into place once the canvas shows them.
  const toSettle = useRef<string[] | null>(null)
  const fitSettled = useRef(false)
  useEffect(() => {
    const added = toSettle.current
    if (!added) return
    toSettle.current = null
    void canvas.current?.arrange(added).then((moves) => {
      setDoc((d) => settled(d, moves))
      if (!fitSettled.current) return
      fitSettled.current = false
      requestAnimationFrame(() => canvas.current?.fit())
    })
  }, [doc.entities, canvas])

  // Lands once, though StrictMode runs the effect twice.
  const seeded = useRef(false)
  useEffect(() => {
    if (seeded.current || !fragment?.length || initial) return
    seeded.current = true
    const spots = fragmentSpots(fragment)
    fetchSubgraph(spaceId, [...spots.keys()])
      .then(({ nodes, edges }) => {
        if (!nodes.length) return
        setName(fragmentHub(nodes, edges).name)
        toSettle.current = nodes.map((n) => n.id)
        fitSettled.current = true
        setDoc((d) =>
          changed(
            d,
            addition(
              nodes,
              nodes.map((n) => spots.get(n.id)!)
            ),
            `Dodano: ${names(nodes)}`
          )
        )
      })
      .catch((error: Error) => toast.error(error.message))
  }, [fragment, initial, spaceId])
  const edges = useCanvasEdges(spaceId, graphIds)
  const firstName = doc.entities.values().next().value?.node.name
  const proposal = useProposal(spaceId, () => ({
    onCanvas: doc.entities,
    links: doc.links,
    viewCenter: canvas.current?.center() ?? { x: 0, y: 0 },
  }))

  const save = useAutosave({
    spaceId,
    analysis: initial && {
      id: initial.id,
      revision: initial.revision,
      savedAt: initial.updated_at,
    },
    doc,
    name: name || firstName || DEFAULT_NAME,
    onSaved: (sent) => setDoc((d) => saved(d, sent)),
    onCreated: (created) => {
      setName(created.name)
      void queryClient.invalidateQueries({ queryKey: ['analyses'] })
      onCreated(created)
    },
  })

  const rename = useMutation({
    mutationFn: (next: string) => updateAnalysis(spaceId, save.id!, { name: next }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['analyses'] }),
  })

  // Entities taken off the canvas, e.g. by undo, drop out of the selection.
  const selected = selection.filter((id) => doc.entities.has(id))
  const selectedPlaced = selected.map((id) => doc.entities.get(id)!)
  const view = proposal.view
  const ghosts = useMemo(() => (view ? visible(view) : []), [view])

  // Worked out only for a lens that needs it, and only when what is linked changes, not on a drag.
  const idKey = ids.join('\n')
  const graphEdges = edges.data?.edges ?? initial?.edges.filter((e) => !e.local)
  const solidEdges = useMemo(
    () => graphEdges && shownEdges(doc, graphEdges),
    // Not on a move: only what is placed and what is linked change the edges.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [graphEdges, doc.links, idKey]
  )
  const found = useMemo(
    () =>
      lens === 'types' || !solidEdges ? null : insights(idKey ? idKey.split('\n') : [], solidEdges),
    [lens, idKey, solidEdges]
  )

  const nodes = useMemo<CanvasNode[]>(() => {
    const fresh = new Map(edges.data?.nodes.map((n) => [n.id, n.degree]))
    const group = new Map(found?.groups.flatMap((g, i) => g.ids.map((id) => [id, i])))
    const share = new Map(found?.brokers.map((b) => [b.id, b.score]))
    const critical = new Set(found?.critical.map((c) => c.id))
    const lensed = (id: string) => {
      if (lens === 'groups' && group.size) {
        const i = group.get(id)
        return { color: i === undefined ? tokenValue('--line') : groupInk(i) }
      }
      if (lens === 'brokers' && share.size) return { size: brokerSize(share.get(id) ?? 0) }
      if (lens === 'critical') return { ring: critical.has(id) }
      return {}
    }
    const localDegree = new Map<string, number>()
    for (const e of solidEdges ?? [])
      if (e.local)
        for (const id of [e.source, e.target])
          if (isLocal(id)) localDegree.set(id, (localDegree.get(id) ?? 0) + 1)
    const placed = [...doc.entities.values()].map(({ node, x, y, local }) => ({
      id: node.id,
      name: node.name,
      label: node.label,
      degree: local ? (localDegree.get(node.id) ?? 0) : (fresh.get(node.id) ?? node.degree),
      local,
      x,
      y,
      ...lensed(node.id),
    }))
    const spots = view?.proposal.spots
    const proposed = ghosts.map((n) => ({ ...n, ...spots!.get(n.id)!, ghost: true }))
    return [...placed, ...proposed]
  }, [doc.entities, edges.data, ghosts, view, found, lens, solidEdges])

  const canvasEdges = useMemo<CanvasEdge[]>(() => {
    const solid = solidEdges ?? []
    const known = new Set(solid.map((e) => e.id))
    const shown = new Set(ghosts.map((g) => g.id))
    const reaches = (id: string) => doc.entities.has(id) || shown.has(id)
    const dashed = (view?.proposal.edges ?? [])
      .filter((e) => !known.has(e.id) && reaches(e.source) && reaches(e.target))
      .filter((e) => shown.has(e.source) || shown.has(e.target))
      .map((e) => ({ ...e, ghost: true }))
    const unique = new Map([...solid, ...dashed].map((e) => [e.id, e]))
    return [...unique.values()]
  }, [solidEdges, ghosts, view, doc.entities])

  const highlight = useMemo<CanvasHighlight>(() => {
    const routes = view?.proposal.routes
    const route = (view?.group && routes?.get(view.group)) || view?.proposal.route || NO_ROUTE
    let lit: Set<string> | null = null
    const members = view?.proposal.memberOf
    if (litGroup && routes?.has(litGroup)) {
      lit = new Set(routes.get(litGroup))
    } else if (litGroup && members) {
      // A group's ghosts with the edges that bring them, and the entity at their other end.
      lit = new Set(ghosts.filter((g) => members.get(g.id)?.has(litGroup)).map((g) => g.id))
      for (const e of canvasEdges) {
        if (!lit.has(e.source) && !lit.has(e.target)) continue
        lit.add(e.id).add(e.source).add(e.target)
      }
    } else if (litIds ?? litArticle) {
      lit = new Set(litIds ?? litArticle!.entity_ids)
      for (const e of canvasEdges) if (lit.has(e.source) && lit.has(e.target)) lit.add(e.id)
    } else if (hoverId) {
      lit = new Set([hoverId])
      for (const e of canvasEdges) {
        if (e.source !== hoverId && e.target !== hoverId) continue
        lit.add(e.id).add(e.source).add(e.target)
      }
    } else if (route.size) {
      lit = new Set(route)
    }
    return { lit, route, hiddenLabels: hidden }
  }, [litGroup, ghosts, litIds, litArticle, hoverId, canvasEdges, view, hidden])

  const types = useMemo(() => {
    const counts = new Map<string, number>()
    for (const { node } of doc.entities.values())
      counts.set(node.label, (counts.get(node.label) ?? 0) + 1)
    return [...counts]
      .map(([label, count]) => ({ label, count }))
      .toSorted((a, b) => b.count - a.count)
  }, [doc.entities])

  // Ghosts were already laid out where they would settle, so taking them moves nothing.
  const add = (added: LoadedNode[], spots: { x: number; y: number }[]) => {
    const ids = added.map((n) => n.id)
    const edges = view?.proposal.edges ?? []
    setDoc((d) =>
      changed(d, addition(added, spots), `Dodano: ${names(added)}`, revealing(d, edges, ids))
    )
    proposal.take(ids)
  }

  const acceptGhost = (id: string) => {
    const node = view?.proposal.nodes.find((n) => n.id === id)
    const spot = view?.proposal.spots.get(id)
    if (node && spot) add([node], [spot])
  }

  const acceptAll = () => {
    if (!view) return
    const all = candidates(view)
    // Only the ghosts in view were laid out among the canvas; the rest find their place now.
    const shown = new Set(ghosts.map((g) => g.id))
    const unplanned = all.filter((n) => !shown.has(n.id)).map((n) => n.id)
    if (unplanned.length) toSettle.current = unplanned
    add(
      all,
      all.map((n) => view.proposal.spots.get(n.id)!)
    )
    proposal.dismiss()
  }

  /** An entity picked by name lands in view, selected, its neighbours proposed if it is the first. */
  const place = async (id: string, known?: LoadedNode) => {
    if (doc.entities.has(id)) {
      setSelection([id])
      canvas.current?.fit([id])
      return
    }
    const node = known ?? (await fetchSubgraph(spaceId, [id])).nodes[0]
    if (!node) return
    const spot = freeSpot(canvas.current?.center() ?? { x: 0, y: 0 }, [...doc.entities.values()])
    toSettle.current = [id]
    setDoc((d) => changed(d, addition([node], [spot]), `Dodano: ${node.name}`))
    setSelection([id])
    if (doc.entities.size === 0) proposal.expand({ node, ...spot })
  }

  const remove = (removed: readonly string[]) => {
    if (!removed.length) return
    const gone = removed.map((id) => doc.entities.get(id)!.node)
    setDoc((d) => changed(d, removal(removed), `Usunięto: ${names(gone)}`))
    setSelection((s) => s.filter((id) => !removed.includes(id)))
  }

  const shownName = name || (save.id ? DEFAULT_NAME : firstName || DEFAULT_NAME)

  return {
    doc,
    name: shownName,
    /** Fetched afresh: the canvas may still be waiting for the links of what was just added. */
    exportGraph: () =>
      void (graphIds.length ? fetchSubgraph(spaceId, graphIds) : Promise.resolve({ edges: [] }))
        .then(({ edges }) => {
          // As this analysis shows them: its overrides, its own entities and relations.
          // The canvas counts y downwards, Gephi upwards.
          const nodes = [...doc.entities.values()].map(({ node, x, y }) => {
            const { description, aliases } = fieldsOf(node)
            return { ...node, description, aliases, x, y: -y }
          })
          downloadGraphml(shownName, nodes, shownEdges(doc, edges))
        })
        .catch((error: Error) => toast.error(error.message)),
    rename: (next: string) => {
      setName(next)
      if (save.id) rename.mutate(next)
    },
    save,
    canUndo: doc.past.length > 0,
    canRedo: doc.future.length > 0,
    lastChange: lastLabel(doc),
    undo: () => setDoc(undone),
    redo: () => setDoc(redone),
    nodes,
    ghosts,
    edges: canvasEdges,
    highlight,
    types,
    hidden,
    toggleType: (label: string) =>
      setHidden((h) => {
        const next = new Set(h)
        if (!next.delete(label)) next.add(label)
        return next
      }),
    selectType: (label: string) =>
      setSelection(
        [...doc.entities.values()].filter((p) => p.node.label === label).map((p) => p.node.id)
      ),
    selected,
    selectedPlaced,
    select: setSelection,
    selectAll: () => setSelection(ids),
    setHoverId,
    setLitArticle,
    setLitGroup,
    setLitIds,
    lens,
    setLens,
    found,
    move: (moves: PlacedId[]) => setDoc((d) => changed(d, movement(d, moves), 'Przesunięto')),
    /** Lay out the selection, or with none the whole canvas, so nothing overlaps. */
    tidy: async () => {
      const moving =
        selection.length > 1 ? selection.filter((id) => doc.entities.has(id)) : undefined
      // A selection is laid out afresh where it stands; the rest of the canvas stays put.
      const moves =
        (await (moving
          ? canvas.current?.tidy(undefined, moving)
          : canvas.current?.tidy(tidyWay.get()))) ?? []
      setDoc((d) => changed(d, movement(d, moves), 'Uporządkowano'))
    },
    saveViewport: (viewport: Viewport) => {
      if (save.id) void updateAnalysis(spaceId, save.id, { viewport }).catch(() => {})
    },
    remove,
    place,
    /** A new entity of this analysis only, in the middle of the view unless placed. */
    createLocal: (fields: NodeFields, spot?: Point) => {
      const at =
        spot ?? freeSpot(canvas.current?.center() ?? { x: 0, y: 0 }, [...doc.entities.values()])
      const added = localAddition(fields, at)
      const [id] = added.keys()
      setDoc((d) => changed(d, added, `Dodano: ${fields.name}`))
      setSelection([id])
    },
    /** Change an entity's fields in this analysis only. */
    editEntity: (id: string, fields: NodeFields) =>
      setDoc((d) => changed(d, override(d, id, fields), `Zmieniono: ${fields.name}`)),
    restoreField: (id: string, field: EntityField) =>
      setDoc((d) => changed(d, restore(d, id, field), 'Przywrócono z grafu')),
    link: (source: string, target: string, type: string) => {
      const id = LOCAL + crypto.randomUUID()
      setDoc((d) =>
        changed(d, new Map(), `Połączono: ${type}`, linking({ id, source, target, type }))
      )
    },
    unlink: (edge: LoadedEdge) =>
      setDoc((d) => changed(d, new Map(), `Usunięto powiązanie: ${edge.type}`, unlinking(edge))),
    retype: (edge: LoadedEdge, type: string) =>
      setDoc((d) => changed(d, new Map(), `Zmieniono typ: ${type}`, retyping(edge, type))),
    proposal,
    acceptGhost,
    acceptAll,
    expand: (root?: Placed, group?: string) => {
      const from = root ?? (selectedPlaced.length === 1 ? selectedPlaced[0] : null)
      if (from) void proposal.expand(from, group)
    },
  }
}

export type AnalysisEditorState = ReturnType<typeof useAnalysisEditor>
