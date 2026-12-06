import type { CSSProperties } from 'react'
import { ArrowRightIcon } from 'lucide-react'
import { Swatch, focusRing } from '@/components/deck'
import { inkFor, inkTint } from '@/design/inks'
import type { Ink } from '@/design/inks'
import { cn } from '@/lib/utils'
import type { ArticleRelationship, MentionedEntity } from '@/types'
import { typeName } from '../spaceText'
import { EntityChip, FragmentCount } from './OutlineChip'
import { DIM, NOT_IN_TEXT, isFollowed } from './outlinePointing'
import type { Pointing } from './outlinePointing'

const keyOf = (label: string, name: string) => `${label}:${name}`

function byType(entities: MentionedEntity[]): [string, string[]][] {
  const groups = new Map<string, string[]>()
  for (const { label, name } of entities) groups.set(label, [...(groups.get(label) ?? []), name])
  return [...groups]
}

const branch =
  'relative py-1 pl-6 before:absolute before:top-0 before:left-0 before:h-full before:border-l-2 before:border-(--branch) last:before:h-1/2 after:absolute after:top-1/2 after:left-0 after:w-4 after:border-t-2 after:border-(--branch)'

function EntityBranches({
  name,
  ink,
  links,
  ...pointing
}: { name: string; ink: Ink; links: ArticleRelationship[] } & Pointing) {
  const { fragments, lit, followed, related, onHover, onSelect } = pointing
  const count = fragments.get(name) ?? 0
  const found = count > 0
  const chosen = isFollowed(followed, name)
  return (
    <div>
      <button
        type="button"
        data-entity={name}
        onMouseEnter={() => onHover({ entity: name })}
        onClick={() => found && onSelect({ entity: name })}
        title={found ? undefined : NOT_IN_TEXT}
        className={cn(
          '-mx-1 inline-flex items-baseline gap-2 px-1 text-left text-sm font-semibold transition-[color,background-color,opacity]',
          found ? 'text-fg' : 'cursor-default text-fg-muted',
          related && !related.names.has(name) && DIM,
          focusRing
        )}
        style={{
          backgroundColor: chosen ? inkTint(ink, 28) : lit.has(name) ? inkTint(ink, 16) : undefined,
        }}
      >
        {name}
        <FragmentCount count={count} />
      </button>
      <ul className="ml-1" style={{ '--branch': inkTint(ink, 45) } as CSSProperties}>
        {links.map((r) => {
          const chosen =
            followed !== null && 'relationship' in followed && followed.relationship === r.id
          const both = lit.has(r.source) && lit.has(r.target)
          const relation = r.type.toLowerCase().replace(/_/g, ' ')
          return (
            <li
              key={`${r.type}|${r.target_label}|${r.target}`}
              onMouseEnter={() => onHover({ relationship: r.id })}
              className={cn(
                branch,
                'transition-opacity',
                related && !related.relationships.has(r.id) && DIM
              )}
            >
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <button
                  type="button"
                  title={relation}
                  onClick={() => onSelect({ relationship: r.id })}
                  className={cn(
                    'max-w-[55%] min-w-0 flex-none truncate px-1 text-left transition-colors hover:text-fg',
                    chosen ? 'font-medium text-fg' : 'text-fg-muted',
                    focusRing
                  )}
                  style={{
                    backgroundColor: chosen
                      ? inkTint(ink, 28)
                      : both
                        ? inkTint(ink, 16)
                        : undefined,
                  }}
                >
                  {relation}
                </button>
                <ArrowRightIcon
                  className="size-3.5 shrink-0"
                  style={{ color: ink.color }}
                  aria-hidden="true"
                />
                <EntityChip name={r.target} label={r.target_label} own={false} {...pointing} />
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function ArticleGraphOutline({
  entities,
  relationships,
  ...pointing
}: { entities: MentionedEntity[]; relationships: ArticleRelationship[] } & Pointing) {
  const outgoing = new Map<string, ArticleRelationship[]>()
  for (const r of relationships) {
    const key = keyOf(r.source_label, r.source)
    outgoing.set(key, [...(outgoing.get(key) ?? []), r])
  }

  return (
    <div className="space-y-6">
      {byType(entities).map(([label, names]) => {
        const ink = inkFor(label)
        const leaves = names.filter((name) => !outgoing.has(keyOf(label, name)))
        return (
          <section key={label}>
            <h3
              onMouseEnter={() => pointing.onHover({ label })}
              title="Najedź, by zobaczyć w tekście wszystkie encje tego typu"
              className="flex w-fit cursor-default items-center gap-2 text-xs font-semibold text-fg-muted transition-colors hover:text-fg"
            >
              <Swatch color={ink.color} />
              {typeName(label)}
              <span className="font-normal text-fg-faint tabular-nums">{names.length}</span>
            </h3>
            <div className="mt-2 space-y-3">
              {names
                .filter((name) => outgoing.has(keyOf(label, name)))
                .map((name) => (
                  <EntityBranches
                    key={name}
                    name={name}
                    ink={ink}
                    links={outgoing.get(keyOf(label, name))!}
                    {...pointing}
                  />
                ))}
              {leaves.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {leaves.map((name) => (
                    <li key={name} className="max-w-full">
                      <EntityChip name={name} label={label} own {...pointing} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
