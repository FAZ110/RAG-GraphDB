import type { Target } from './citation'

export interface Pointing {
  fragments: ReadonlyMap<string, number>
  lit: ReadonlySet<string>
  followed: Target | null
  related: { names: ReadonlySet<string>; relationships: ReadonlySet<string> } | null
  onHover: (target: Target) => void
  onSelect: (target: Target) => void
}

export const isFollowed = (followed: Target | null, name: string) =>
  followed !== null && 'entity' in followed && followed.entity === name

export const DIM = 'opacity-40'

export const NOT_IN_TEXT = 'Tekst nie wymienia tej nazwy wprost'
