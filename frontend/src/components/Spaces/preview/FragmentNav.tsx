import { ChevronDownIcon, ChevronUpIcon, XIcon } from 'lucide-react'
import { IconButton, Swatch } from '@/components/deck'
import { spanKey } from './citation'
import type { Citation } from './citation'

interface Props {
  citation: Citation
  at: number
  onGo: (index: number) => void
  onClose: () => void
}

const onDark =
  'text-fg-inverse-muted hover:text-fg-inverse hover:bg-fg-inverse/10 focus-visible:ring-fg-inverse'
const lifted = (color: string) => `color-mix(in oklch, ${color} 60%, white)`

export function FragmentNav({ citation, at, onGo, onClose }: Props) {
  const count = citation.spans.length
  const inferred = count > 0 && citation.inferred.has(spanKey(citation.spans[at]))
  return (
    <div className="pointer-events-none sticky bottom-4 z-10 mx-8 mb-6 flex justify-center">
      <div
        role="navigation"
        aria-label="Fragmenty"
        className="pointer-events-auto flex max-w-full min-w-0 items-center gap-2.5 bg-fg py-0.5 pr-0.5 pl-3 text-fg-inverse"
      >
        <span
          title={citation.heading.map((part) => part.text).join(' ')}
          className="flex min-w-0 items-center gap-2 text-sm"
        >
          {citation.heading.map((part, i) =>
            part.color ? (
              <span key={i} className="flex min-w-0 items-center gap-1.5">
                <Swatch color={lifted(part.color)} />
                <span className="truncate font-semibold">{part.text}</span>
              </span>
            ) : (
              <span key={i} className="shrink-0 text-xs text-fg-inverse-muted">
                {part.text}
              </span>
            )
          )}
        </span>
        {count === 0 && (
          <span className="shrink-0 text-xs text-fg-inverse-muted">Brak cytatu w tekście</span>
        )}
        {inferred && (
          <span
            title="Nazwa nie występuje w tym zdaniu. Model powiązał je z encją na podstawie kontekstu."
            className="shrink-0 border-b border-dashed border-fg-inverse-muted text-xs text-fg-inverse"
          >
            Wywnioskowane przez model
          </span>
        )}
        {count > 1 && (
          <>
            <span className="shrink-0 text-xs text-fg-inverse-muted tabular-nums">
              {at + 1} / {count}
            </span>
            <span aria-hidden className="h-4 w-px shrink-0 bg-fg-inverse/20" />
            <span className="flex shrink-0">
              <IconButton
                label="Poprzedni fragment"
                variant="ghost"
                size="icon-sm"
                className={onDark}
                onClick={() => onGo((at - 1 + count) % count)}
              >
                <ChevronUpIcon />
              </IconButton>
              <IconButton
                label="Następny fragment"
                variant="ghost"
                size="icon-sm"
                className={onDark}
                onClick={() => onGo((at + 1) % count)}
              >
                <ChevronDownIcon />
              </IconButton>
            </span>
          </>
        )}
        <IconButton
          label="Przestań śledzić"
          variant="ghost"
          size="icon-sm"
          className={onDark}
          onClick={onClose}
        >
          <XIcon />
        </IconButton>
      </div>
    </div>
  )
}
