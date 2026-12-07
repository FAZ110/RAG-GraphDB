import { PencilIcon, Trash2Icon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { Button, IconButton } from '@/components/deck'
import { relationName } from '@/components/canvas/relationName'
import { EdgeTypeForm } from '@/components/graph-map/EditForms'
import { FloatingPanel } from '@/components/workspace/FloatingPanel'
import type { LoadedEdge } from '@/types'

interface Props {
  edge: LoadedEdge
  sourceName: string
  targetName: string
  onRetype: (type: string) => void
  onRemove: () => void
  onClose: () => void
}

/** A relation picked on the canvas, changed or taken off for this analysis only. */
export function EdgePanel({ edge, sourceName, targetName, onRetype, onRemove, onClose }: Props) {
  const [editing, setEditing] = useState(false)

  return (
    <FloatingPanel
      title={<span className="font-normal text-fg-subtle">Powiązanie</span>}
      aside={
        <IconButton variant="ghost" size="icon-sm" label="Zamknij (Esc)" onClick={onClose}>
          <XIcon />
        </IconButton>
      }
    >
      <div className="px-3 pt-2 pb-3">
        <p className="text-sm text-fg">
          <span className="font-semibold">{sourceName}</span>{' '}
          <span className="text-fg-muted">{relationName(edge.type)}</span>{' '}
          <span className="font-semibold">{targetName}</span>
        </p>
        <p className="mt-1 text-xs text-fg-subtle">
          {edge.local
            ? 'Tylko w tej analizie.'
            : 'Z grafu przestrzeni; zmiana dotyczy tylko tej analizy.'}
        </p>
        {editing ? (
          <div className="mt-3">
            <EdgeTypeForm
              initial={edge.type}
              pending={false}
              error={null}
              submitLabel="Zapisz w analizie"
              onSubmit={(type) => {
                onRetype(type)
                setEditing(false)
              }}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <div className="mt-3 flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
              <PencilIcon />
              Zmień typ
            </Button>
            <Button size="sm" variant="secondary" onClick={onRemove}>
              <Trash2Icon />
              Usuń z analizy
            </Button>
          </div>
        )}
      </div>
    </FloatingPanel>
  )
}
