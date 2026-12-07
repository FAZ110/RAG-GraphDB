import { Swatch, focusRing } from '@/components/deck'
import { inkFor, inkTint } from '@/design/inks'
import { cn } from '@/lib/utils'
import { DIM, NOT_IN_TEXT, isFollowed } from './outlinePointing'
import type { Pointing } from './outlinePointing'

export function FragmentCount({ count }: { count: number }) {
  if (count < 2) return null
  return (
    <span className="shrink-0 text-xs font-normal text-fg-faint tabular-nums" title="Fragmenty">
      {count}
    </span>
  )
}

export function EntityChip({
  name,
  label,
  own,
  fragments,
  lit,
  followed,
  related,
  onHover,
  onSelect,
}: { name: string; label: string; own: boolean } & Pointing) {
  const ink = inkFor(label)
  const chosen = isFollowed(followed, name)
  const count = fragments.get(name) ?? 0
  const found = count > 0
  return (
    <button
      type="button"
      data-entity={own ? name : undefined}
      onMouseEnter={() => onHover({ entity: name })}
      onClick={() => found && onSelect({ entity: name })}
      title={found ? name : `${name}. ${NOT_IN_TEXT}`}
      className={cn(
        'inline-flex max-w-full min-w-0 items-center gap-2 border bg-surface px-2 py-0.5 text-left text-sm transition-[color,border-color,background-color,opacity]',
        found ? 'text-fg-soft' : 'cursor-default text-fg-faint',
        own && related && !related.names.has(name) && DIM,
        focusRing
      )}
      style={{
        borderColor: chosen || lit.has(name) ? ink.color : 'var(--line-soft)',
        backgroundColor: chosen ? inkTint(ink, 16) : undefined,
      }}
    >
      <Swatch color={ink.color} />
      <span className="truncate">{name}</span>
      {own && <FragmentCount count={count} />}
    </button>
  )
}
