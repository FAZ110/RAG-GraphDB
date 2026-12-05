import { ArrowLeftRightIcon, XIcon } from 'lucide-react'
import { Button, ErrorNote, IconButton, Kbd } from '@/components/deck'
import { EdgeTypeForm } from './EditForms'
import type { PickKind } from './types'

interface Named {
  id: string
  name: string
}

interface Props {
  kind: PickKind
  from: Named
  to: Named | null
  pending: boolean
  error: string | null
  /** For a link, the relation's type; a merge needs nothing more. */
  onConfirm: (type?: string) => void
  onSwap: () => void
  onCancel: () => void
  /** Said under the pair, e.g. where a link will be kept. */
  note?: string
}

/** Pairs two entities, the first picked before, the second clicked: to merge them or link them. */
export function MapPickBar({
  kind,
  from,
  to,
  pending,
  error,
  onConfirm,
  onSwap,
  onCancel,
  note,
}: Props) {
  if (!to) {
    return (
      <div className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
        <span className="text-fg-muted">
          Kliknij encję, {kind === 'merge' ? 'z którą scalić' : 'z którą powiązać'}{' '}
          <span className="font-semibold text-fg">{from.name}</span>
        </span>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Anuluj <Kbd>Esc</Kbd>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-2 px-3 py-2 text-sm">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-fg">
          <span className="font-semibold">{from.name}</span>
          <span className="text-fg-muted">
            {kind === 'merge' ? ' zostanie włączony w ' : ' → '}
          </span>
          <span className="font-semibold">{to.name}</span>
        </p>
        <IconButton variant="ghost" size="icon-sm" label="Zamień kierunek" onClick={onSwap}>
          <ArrowLeftRightIcon />
        </IconButton>
        <IconButton variant="ghost" size="icon-sm" label="Anuluj (Esc)" onClick={onCancel}>
          <XIcon />
        </IconButton>
      </div>
      {kind === 'merge' ? (
        <>
          <p className="text-xs text-fg-subtle">
            Wzmianki, powiązania i aliasy przejdą do „{to.name}”, a „{from.name}” zostanie jego
            aliasem i zniknie z grafu.
          </p>
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="flex justify-end">
            <Button size="sm" variant="primary" disabled={pending} onClick={() => onConfirm()}>
              {pending ? 'Scalam…' : 'Scal'}
            </Button>
          </div>
        </>
      ) : (
        <>
          {note && <p className="text-xs text-fg-subtle">{note}</p>}
          <EdgeTypeForm
            initial=""
            pending={pending}
            error={error}
            submitLabel="Powiąż"
            onSubmit={(type) => onConfirm(type)}
            onCancel={onCancel}
          />
        </>
      )}
    </div>
  )
}
