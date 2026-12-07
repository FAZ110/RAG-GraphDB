import {
  CircleDotDashedIcon,
  NewspaperIcon,
  PencilIcon,
  RouteIcon,
  SplineIcon,
  Trash2Icon,
  Undo2Icon,
} from 'lucide-react'
import { useState } from 'react'
import { Button, IconButton, Swatch } from '@/components/deck'
import { NodeForm } from '@/components/graph-map/EditForms'
import { typeName } from '@/components/Spaces/spaceText'
import { FloatingPanel } from '@/components/workspace/FloatingPanel'
import { inkFor } from '@/design/inks'
import type { LoadedNode, NodeFields } from '@/types'
import type { EntityField, RelationGroup } from '@/types/analysis'
import { fieldsOf } from '../state/canvasDoc'
import { Mentions } from './Mentions'
import { RelationGroups } from './RelationGroups'
import { Section } from './Section'

interface Props {
  spaceId: string
  node: LoadedNode
  onExpand: (group?: RelationGroup) => void
  onMentions: () => void
  /** Start a path from it; the next entity clicked is where it leads. */
  onPath: () => void
  onRemove: () => void
  onOpenArticle: (articleId: string) => void
  /** Made in this analysis: no articles or graph relations to show. */
  local?: boolean
  /** Fields this analysis changed of a graph entity. */
  overridden?: readonly EntityField[]
  onEdit: (fields: NodeFields) => void
  onRestore: (field: EntityField) => void
  /** Pick the entity to link this one to, as on the space map. */
  onLink: () => void
}

const FIELD_NAMES: Record<EntityField, string> = {
  name: 'nazwa',
  label: 'kategoria',
  description: 'opis',
  aliases: 'aliasy',
}

export function EntityInspector({
  spaceId,
  node,
  onExpand,
  onMentions,
  onPath,
  onRemove,
  onOpenArticle,
  local = false,
  overridden = [],
  onEdit,
  onRestore,
  onLink,
}: Props) {
  const [editing, setEditing] = useState(false)
  const description = node.properties.description as string | null | undefined
  const aliases = (node.properties.aliases as string[] | undefined) ?? []

  return (
    <FloatingPanel
      title={
        <span className="flex items-center gap-2 font-normal text-fg-subtle">
          <Swatch color={inkFor(node.label).color} className="rounded-full" />
          {typeName(node.label)}
        </span>
      }
      aside={
        <IconButton
          variant="remove"
          size="icon-sm"
          label={local ? 'Usuń' : 'Usuń z analizy'}
          onClick={onRemove}
        >
          <Trash2Icon />
        </IconButton>
      }
    >
      {editing ? (
        <div className="px-3 pt-2 pb-3">
          <NodeForm
            initial={fieldsOf(node)}
            spaceId={spaceId}
            pending={false}
            error={null}
            submitLabel="Zapisz w analizie"
            onSubmit={(fields) => {
              onEdit(fields)
              setEditing(false)
            }}
            onCancel={() => setEditing(false)}
          />
          <p className="mt-2 text-xs text-fg-subtle">
            {local
              ? 'Ta encja istnieje tylko w tej analizie.'
              : 'Zmiana dotyczy tylko tej analizy; graf przestrzeni zostaje bez zmian.'}
          </p>
        </div>
      ) : (
        <>
          <div className="px-3 pt-2 pb-3">
            {local && (
              <p className="mb-1 text-xs font-medium text-fg-subtle">Tylko w tej analizie</p>
            )}
            <p className="text-heading text-fg">{node.name}</p>
            {aliases.length > 0 && (
              <p className="mt-0.5 text-xs text-fg-subtle">także: {aliases.join(', ')}</p>
            )}
            {description && (
              <p className="mt-2 line-clamp-5 text-sm text-fg-muted">{description}</p>
            )}
            {overridden.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1 text-xs text-fg-subtle">
                Zmienione w tej analizie:
                {overridden.map((field) => (
                  <button
                    key={field}
                    type="button"
                    title="Przywróć wartość z grafu"
                    onClick={() => onRestore(field)}
                    className="inline-flex items-center gap-0.5 border border-line px-1.5 py-0.5 hover:text-fg"
                  >
                    {FIELD_NAMES[field]}
                    <Undo2Icon className="size-3" />
                  </button>
                ))}
              </div>
            )}
            {!local && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {/* Three to a row leave no room for the shortcuts, which the titles give instead. */}
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => onExpand()}
                  title="Rozwiń (E)"
                  className="px-2"
                >
                  <CircleDotDashedIcon />
                  Rozwiń
                </Button>
                <Button
                  size="sm"
                  onClick={onMentions}
                  title="Wymieniane razem w artykułach (M)"
                  className="px-2"
                >
                  <NewspaperIcon />
                  Razem
                </Button>
                <Button
                  size="sm"
                  onClick={onPath}
                  title="Najkrótsza ścieżka do innej encji (P)"
                  className="px-2"
                >
                  <RouteIcon />
                  Ścieżka
                </Button>
              </div>
            )}
            {/* The same edits as on the space map, kept to this analysis. */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                <PencilIcon />
                Edytuj
              </Button>
              <Button size="sm" variant="secondary" onClick={onLink}>
                <SplineIcon />
                Powiąż z…
              </Button>
            </div>
          </div>
          {!local && (
            <>
              <Section title="Powiązania w grafie">
                <RelationGroups spaceId={spaceId} nodeId={node.id} onExpand={onExpand} />
              </Section>
              <Mentions spaceId={spaceId} node={node} onOpenArticle={onOpenArticle} />
            </>
          )}
        </>
      )}
    </FloatingPanel>
  )
}
