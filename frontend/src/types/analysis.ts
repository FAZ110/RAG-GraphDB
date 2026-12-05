import type { LoadedEdge, LoadedNode, NodeFields } from './index'

export interface LabelCount {
  label: string
  count: number
}

export interface AnalysisSummary {
  id: string
  space_id: string
  name: string
  created_at: string
  updated_at: string
  entity_count: number
  labels: LabelCount[]
}

export interface AnalysisListItem extends AnalysisSummary {
  space_name: string
}

export interface Point {
  x: number
  y: number
}

export interface Viewport extends Point {
  zoom: number
}

/** The fields of an entity an analysis can change for itself. */
export type EntityField = keyof NodeFields

export interface CanvasEntity extends LoadedNode, Point {
  /** Fields this analysis changed, and what the graph has for them. */
  overridden?: EntityField[]
  original?: Partial<NodeFields>
  /** Made in this analysis; the graph does not have it. */
  local?: boolean
}

export interface LocalEdge {
  id: string
  source: string
  target: string
  type: string
}

export interface Analysis extends AnalysisSummary {
  revision: number
  viewport: Viewport | null
  entities: CanvasEntity[]
  edges: LoadedEdge[]
  article_ids: string[]
  /** Graph relations left off this analysis, as edgeKey gives them. */
  hidden_edges: string[]
}

export interface PlacedId extends Point {
  id: string
}

export interface PlacedChange extends PlacedId {
  overrides?: Partial<NodeFields>
  local?: NodeFields
}

export interface CanvasChanges {
  revision: number
  place?: PlacedChange[]
  remove?: string[]
  cite?: string[]
  uncite?: string[]
  edges_add?: LocalEdge[]
  edges_remove?: string[]
  hide?: string[]
  unhide?: string[]
}

export interface CanvasSaved {
  revision: number
  updated_at: string
}

export interface RelationGroup {
  direction: 'in' | 'out'
  type: string
  label: string
  count: number
}

export interface Subgraph {
  nodes: LoadedNode[]
  edges: LoadedEdge[]
}

export interface CommonResult extends Subgraph {
  nodes: (LoadedNode & { shared: string[] })[]
  total: number
}

export interface PathResult {
  nodes: LoadedNode[]
  paths: { node_ids: string[]; edges: LoadedEdge[] }[]
}

export interface EntityPage {
  nodes: LoadedNode[]
  total: number
}

export interface SourceArticle {
  id: string
  title: string | null
  url: string | null
  created_at: string
  entity_ids: string[]
}
