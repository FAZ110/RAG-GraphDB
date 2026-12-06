import { PENCIL, inkFor } from '@/design/inks'
import type { Ink } from '@/design/inks'
import type { ArticleDetail, Span } from '@/types'
import { typeName } from '../spaceText'

export type Target = { entity: string } | { relationship: string } | { label: string }

export interface HeadingPart {
  text: string
  color?: string
}

export interface Citation {
  heading: HeadingPart[]
  ink: Ink
  spans: Span[]
  inferred: ReadonlySet<string>
  names: string[]
}

export const spanKey = (span: Span) => span.join(':')

const inOrder = (spans: Span[]): Span[] =>
  [...new Map(spans.map((s) => [spanKey(s), s])).values()].sort((x, y) => x[0] - y[0])

export const sameTarget = (a: Target | null, b: Target | null): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

export function citationOf(article: ArticleDetail, target: Target): Citation | null {
  if ('relationship' in target) {
    const r = article.relationships.find((r) => r.id === target.relationship)
    if (!r) return null
    const relation = r.type.toLowerCase().replace(/_/g, ' ')
    return {
      heading: [
        { text: r.source, color: inkFor(r.source_label).color },
        { text: relation },
        { text: r.target, color: inkFor(r.target_label).color },
      ],
      ink: PENCIL,
      spans: inOrder(r.spans),
      inferred: new Set(),
      names: [r.source, r.target],
    }
  }
  if ('label' in target) {
    const names = article.entities.filter((e) => e.label === target.label).map((e) => e.name)
    const ink = inkFor(target.label)
    return {
      heading: [{ text: typeName(target.label), color: ink.color }],
      ink,
      spans: [],
      inferred: new Set(),
      names,
    }
  }
  const entities = article.entities.filter((e) => e.name === target.entity)
  if (entities.length === 0) return null
  const ink = inkFor(entities[0].label)
  return {
    heading: [{ text: target.entity, color: ink.color }],
    ink,
    spans: inOrder(entities.flatMap((e) => e.spans)),
    inferred: new Set(entities.flatMap((e) => e.inferred).map(spanKey)),
    names: [target.entity],
  }
}

export function targetOf(article: ArticleDetail, id: string | null): Target | null {
  if (!id) return null
  if (article.relationships.some((r) => r.id === id)) return { relationship: id }
  const entity = article.entities.find((e) => e.id === id)
  return entity ? { entity: entity.name } : null
}

export function relatedTo(
  article: ArticleDetail,
  target: Target | null
): { names: ReadonlySet<string>; relationships: ReadonlySet<string> } | null {
  if (!target || 'label' in target) return null
  const links =
    'relationship' in target
      ? article.relationships.filter((r) => r.id === target.relationship)
      : article.relationships.filter(
          (r) => r.source === target.entity || r.target === target.entity
        )
  const names = links.flatMap((r) => [r.source, r.target])
  if ('entity' in target) names.push(target.entity)
  return { names: new Set(names), relationships: new Set(links.map((r) => r.id)) }
}
