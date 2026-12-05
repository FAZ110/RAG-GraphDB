import type { LoadedEdge, LoadedNode, NodeFields } from '@/types'
import type {
  CanvasChanges,
  CanvasEntity,
  EntityField,
  LocalEdge,
  PlacedChange,
  PlacedId,
  Point,
} from '@/types/analysis'

export interface Placed extends Point {
  node: LoadedNode
  /** Fields this analysis changed of a graph entity, and what the graph has for them. */
  overridden?: readonly EntityField[]
  original?: Partial<NodeFields>
  /** Made in this analysis; the graph does not have it. */
  local?: boolean
}

/** What a change leaves each touched entity as; null takes it off the canvas. */
export type Patch = ReadonlyMap<string, Placed | null>

/**
 * What a change leaves each touched relation as, by a local relation's id or a graph relation's
 * edgeKey: a local relation, 'hidden' for a graph one left off, null for neither.
 */
export type Link = LocalEdge | 'hidden'
export type LinkPatch = ReadonlyMap<string, Link | null>

interface Step {
  label: string
  before: Patch
  after: Patch
  linksBefore: LinkPatch
  linksAfter: LinkPatch
}

export interface CanvasDoc {
  entities: ReadonlyMap<string, Placed>
  links: ReadonlyMap<string, Link>
  past: readonly Step[]
  future: readonly Step[]
  /**
   * Entities and relations changed since the last save, by the number of the change that last
   * touched them; relations under LINK + their key.
   */
  dirty: ReadonlyMap<string, number>
  seq: number
}

const HISTORY = 100
const LINK = 'link:'
export const LOCAL = 'local:'
const FIELDS: readonly EntityField[] = ['name', 'label', 'description', 'aliases']
const NO_LINKS: LinkPatch = new Map()

export const isLocal = (id: string) => id.startsWith(LOCAL)
export const edgeKey = (e: { source: string; type: string; target: string }) =>
  `${e.source}|${e.type}|${e.target}`

export function loadedDoc(
  entities: readonly CanvasEntity[],
  edges: readonly LoadedEdge[] = [],
  hidden: readonly string[] = []
): CanvasDoc {
  const links = new Map<string, Link>(hidden.map((key) => [key, 'hidden']))
  for (const { id, source, target, type, local } of edges)
    if (local) links.set(id, { id, source, target, type })
  return {
    entities: new Map(
      entities.map(({ x, y, overridden, original, local, ...node }) => [
        node.id,
        { node, x, y, overridden, original, local },
      ])
    ),
    links,
    past: [],
    future: [],
    dirty: new Map(),
    seq: 0,
  }
}

function applied(doc: CanvasDoc, patch: Patch, links: LinkPatch): CanvasDoc {
  const entities = new Map(doc.entities)
  const nextLinks = new Map(doc.links)
  const dirty = new Map(doc.dirty)
  const seq = doc.seq + 1
  for (const [id, placed] of patch) {
    if (placed) entities.set(id, placed)
    else entities.delete(id)
    dirty.set(id, seq)
  }
  for (const [key, link] of links) {
    if (link) nextLinks.set(key, link)
    else nextLinks.delete(key)
    dirty.set(LINK + key, seq)
  }
  return { ...doc, entities, links: nextLinks, dirty, seq }
}

/** Apply a change the user made, so it can be undone. */
export function changed(
  doc: CanvasDoc,
  after: Patch,
  label: string,
  links: LinkPatch = NO_LINKS
): CanvasDoc {
  // A local entity exists only here, so its local relations go with it.
  const linksAfter = new Map(links)
  for (const [id, placed] of after) {
    if (placed || !isLocal(id)) continue
    for (const [key, link] of doc.links)
      if (link !== 'hidden' && (link.source === id || link.target === id)) linksAfter.set(key, null)
  }
  if (after.size === 0 && linksAfter.size === 0) return doc
  const before = new Map([...after.keys()].map((id) => [id, doc.entities.get(id) ?? null]))
  const linksBefore = new Map([...linksAfter.keys()].map((k) => [k, doc.links.get(k) ?? null]))
  const step = { label, before, after, linksBefore, linksAfter }
  return {
    ...applied(doc, after, linksAfter),
    past: [...doc.past, step].slice(-HISTORY),
    future: [],
  }
}

export function undone(doc: CanvasDoc): CanvasDoc {
  const step = doc.past.at(-1)
  if (!step) return doc
  return {
    ...applied(doc, step.before, step.linksBefore),
    past: doc.past.slice(0, -1),
    future: [step, ...doc.future],
  }
}

export function redone(doc: CanvasDoc): CanvasDoc {
  const step = doc.future[0]
  if (!step) return doc
  return {
    ...applied(doc, step.after, step.linksAfter),
    past: [...doc.past, step],
    future: doc.future.slice(1),
  }
}

/** Fresher data for entities on the canvas, e.g. degrees; not a change to save or undo. */
export function refreshed(doc: CanvasDoc, nodes: readonly LoadedNode[]): CanvasDoc {
  const stale = nodes.filter((n) => {
    const placed = doc.entities.get(n.id)
    return placed && (placed.node.degree !== n.degree || placed.node.name !== n.name)
  })
  if (!stale.length) return doc
  const entities = new Map(doc.entities)
  for (const node of stale) entities.set(node.id, { ...entities.get(node.id)!, node })
  return { ...doc, entities }
}

/** Forget the changes a save sent, keeping those made while it was on its way. */
export function saved(doc: CanvasDoc, sent: ReadonlyMap<string, number>): CanvasDoc {
  const dirty = new Map(doc.dirty)
  for (const [id, seq] of sent) if (dirty.get(id) === seq) dirty.delete(id)
  return { ...doc, dirty }
}

/** The fields an entity shows, whatever the graph left unset. */
export function fieldsOf(node: LoadedNode): NodeFields {
  return {
    name: node.name,
    label: node.label,
    description: (node.properties.description as string | null | undefined) ?? null,
    aliases: (node.properties.aliases as string[] | undefined) ?? [],
  }
}

function placedChange(id: string, placed: Placed): PlacedChange {
  const change: PlacedChange = { id, x: placed.x, y: placed.y }
  const fields = fieldsOf(placed.node)
  if (placed.local) change.local = fields
  // Sent whole every time, so an override undone, or gone with the entity, is gone on the server.
  else change.overrides = Object.fromEntries((placed.overridden ?? []).map((f) => [f, fields[f]]))
  return change
}

/** Every entity on the canvas as a new analysis is created with. */
export const placedChanges = (doc: CanvasDoc) =>
  [...doc.entities].map(([id, placed]) => placedChange(id, placed))

/** What to send: every change since the last save, as the canvas now stands. */
export function pending(doc: CanvasDoc): Omit<CanvasChanges, 'revision'> & {
  place: PlacedChange[]
  remove: string[]
} {
  const place: PlacedChange[] = []
  const remove: string[] = []
  const lists = {
    edges_add: [] as LocalEdge[],
    edges_remove: [] as string[],
    hide: [] as string[],
    unhide: [] as string[],
  }
  for (const id of doc.dirty.keys()) {
    if (id.startsWith(LINK)) {
      const key = id.slice(LINK.length)
      const link = doc.links.get(key)
      if (link === 'hidden') lists.hide.push(key)
      else if (link) lists.edges_add.push(link)
      else if (isLocal(key)) lists.edges_remove.push(key)
      else lists.unhide.push(key)
      continue
    }
    const placed = doc.entities.get(id)
    if (placed) place.push(placedChange(id, placed))
    else remove.push(id)
  }
  const rest = Object.fromEntries(Object.entries(lists).filter(([, list]) => list.length))
  return { place, remove, ...rest }
}

export const lastLabel = (doc: CanvasDoc) => doc.past.at(-1)?.label ?? null

export function addition(nodes: readonly LoadedNode[], spots: readonly Point[]): Patch {
  return new Map(nodes.map((node, i) => [node.id, { node, ...spots[i] }]))
}

function withFields(node: LoadedNode, fields: NodeFields): LoadedNode {
  return {
    ...node,
    name: fields.name,
    label: fields.label,
    properties: {
      ...node.properties,
      name: fields.name,
      label: fields.label,
      description: fields.description ?? null,
      aliases: fields.aliases ?? [],
    },
  }
}

/** A new entity made in this analysis, with an id of its own. */
export function localAddition(fields: NodeFields, spot: Point): Patch {
  const id = LOCAL + crypto.randomUUID()
  const node = withFields({ id, label: '', name: '', degree: 0, properties: {} }, fields)
  return new Map([[id, { node, ...spot, local: true }]])
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * An entity's fields as this analysis shows them. A local entity just takes them; a graph entity
 * keeps as overridden only the fields that differ from what the graph has.
 */
export function override(doc: CanvasDoc, id: string, fields: NodeFields): Patch {
  const placed = doc.entities.get(id)
  if (!placed) return new Map()
  const node = withFields(placed.node, fields)
  if (placed.local) return new Map([[id, { ...placed, node }]])
  const original = { ...fieldsOf(placed.node), ...placed.original }
  const shown = fieldsOf(node)
  const overridden = FIELDS.filter((f) => !same(shown[f], original[f]))
  return new Map([[id, { ...placed, node, overridden, original }]])
}

/** Show the graph's value of a field this analysis overrode. */
export function restore(doc: CanvasDoc, id: string, field: EntityField): Patch {
  const placed = doc.entities.get(id)
  if (!placed?.original || !(field in placed.original)) return new Map()
  return override(doc, id, { ...fieldsOf(placed.node), [field]: placed.original[field] })
}

export function removal(ids: readonly string[]): Patch {
  return new Map(ids.map((id) => [id, null]))
}

export function linking(edge: LocalEdge): LinkPatch {
  return new Map([[edge.id, edge]])
}

/** Off this analysis: a local relation is deleted, a graph one hidden. */
export function unlinking(edge: LoadedEdge): LinkPatch {
  return edge.local ? new Map([[edge.id, null]]) : new Map([[edgeKey(edge), 'hidden']])
}

/** A graph relation's type cannot change here, so it is hidden and a local one takes its place. */
export function retyping(edge: LoadedEdge, type: string): LinkPatch {
  const { source, target } = edge
  if (edge.local) return linking({ id: edge.id, source, target, type })
  const id = LOCAL + crypto.randomUUID()
  return new Map<string, Link>([
    [edgeKey(edge), 'hidden'],
    [id, { id, source, target, type }],
  ])
}

/**
 * Hidden graph relations of a proposal that bring the entities taken from it: taking an entity
 * again shows how the proposal found it, whatever was taken off before.
 */
export function revealing(
  doc: CanvasDoc,
  edges: readonly LoadedEdge[],
  taken: readonly string[]
): LinkPatch {
  const ids = new Set(taken)
  return new Map(
    edges
      .filter((e) => ids.has(e.source) || ids.has(e.target))
      .map(edgeKey)
      .filter((key) => doc.links.get(key) === 'hidden')
      .map((key) => [key, null])
  )
}

/** The relations to draw: the graph's not hidden here, and local ones between what is placed. */
export function shownEdges(doc: CanvasDoc, graph: readonly LoadedEdge[]): LoadedEdge[] {
  const local = [...doc.links.values()]
    .filter((l): l is LocalEdge => l !== 'hidden')
    .filter((l) => doc.entities.has(l.source) && doc.entities.has(l.target))
    .map((l) => ({ ...l, local: true }))
  return [...graph.filter((e) => !doc.links.has(edgeKey(e))), ...local]
}

/** What a path search needs of the links: graph relations hidden here, and local ones. */
export function linkView(links: ReadonlyMap<string, Link> = new Map()) {
  const hidden: string[] = []
  const extra: LocalEdge[] = []
  for (const [key, link] of links) {
    if (link === 'hidden') hidden.push(key)
    else extra.push(link)
  }
  return { hidden, extra }
}

export function movement(doc: CanvasDoc, moves: readonly PlacedId[]): Patch {
  return new Map(
    moves
      .filter((m) => doc.entities.has(m.id))
      .map(({ id, x, y }) => [id, { ...doc.entities.get(id)!, x, y }])
  )
}

/**
 * Where the layout settled entities the last change added, folded into that change: undoing
 * it takes them away, redoing it puts them back where they settled. Saved like any change.
 */
export function settled(doc: CanvasDoc, moves: readonly PlacedId[]): CanvasDoc {
  const patch = movement(doc, moves)
  if (patch.size === 0) return doc
  const step = doc.past.at(-1)
  const next = applied(doc, patch, NO_LINKS)
  if (!step) return next
  const after = new Map(step.after)
  for (const [id, placed] of patch) if (after.get(id)) after.set(id, placed)
  return { ...next, past: [...doc.past.slice(0, -1), { ...step, after }], future: doc.future }
}
