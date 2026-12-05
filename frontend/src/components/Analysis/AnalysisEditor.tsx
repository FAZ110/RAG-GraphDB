import { AnimatePresence, motion } from 'motion/react'
import {
  BlendIcon,
  CircleDotDashedIcon,
  PlusIcon,
  NewspaperIcon,
  RouteIcon,
  WaypointsIcon,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { GraphCanvas } from '@/components/canvas/GraphCanvas'
import { IconButton } from '@/components/deck'
import { NodeCreateModal } from '@/components/graph-map/EditForms'
import { MapPickBar } from '@/components/graph-map/MapPickBar'
import type { CanvasHandle, Insets } from '@/components/canvas/types'
import { ArticlePreview } from '@/components/Spaces/preview/ArticlePreview'
import { inkFor, inkTint } from '@/design/inks'
import { slideFromEnd, staggerDelay } from '@/design/motion'
import { cn } from '@/lib/utils'
import type { Space } from '@/types'
import type { Analysis, Point } from '@/types/analysis'
import { WindowLayer } from '@/components/workspace/WindowLayer'
import { EditorBar } from './bar/EditorBar'
import { Dock } from './dock/Dock'
import { DockSearch } from './dock/DockSearch'
import { SearchBrowser } from './dock/SearchBrowser'
import { TidyButton } from './dock/TidyButton'
import { useDockSearch } from './dock/useDockSearch'
import { useCanvasSources } from './state/useCanvasSources'
import { PickBar } from './dock/PickBar'
import { ProposalBar } from './dock/ProposalBar'
import { ToolButton } from './dock/ToolButton'
import { EmptyCanvas } from './EmptyCanvas'
import { EdgePanel } from './panels/EdgePanel'
import { EntityInspector } from './panels/EntityInspector'
import { LayersPanel } from './panels/LayersPanel'
import { SelectionInspector } from './panels/SelectionInspector'
import { SourcesPanel } from './panels/SourcesPanel'
import { CHROME_INSET } from './layout'
import { relationGroupKey } from './proposal/proposal'
import { QueryHost } from './query/QueryHost'
import type { QueryAnswer, QueryHostHandle } from './query/QueryHost'
import { useAnalysisEditor } from './useAnalysisEditor'
import type { Fragment } from './fragment'
import { useEditorKeys } from './useEditorKeys'
import { useToolPicking } from './useToolPicking'

interface Props {
  space: Space
  initial: Analysis | null
  fragment?: Fragment
  onCreated: (analysis: Analysis) => void
  onReload: () => void
}

export function AnalysisEditor({ space, initial, fragment, onCreated, onReload }: Props) {
  const canvas = useRef<CanvasHandle>(null)
  const editor = useAnalysisEditor(space.id, initial, canvas, onCreated, fragment)
  const search = useRef<HTMLInputElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const left = useRef<HTMLDivElement>(null)
  const right = useRef<HTMLDivElement>(null)
  const bottom = useRef<HTMLDivElement>(null)
  // The article open in the side sheet, and the entity whose passages it marks and scrolls to.
  const [article, setArticle] = useState<{ id: string; focusId: string | null } | null>(null)
  const [blank, setBlank] = useState(false)
  // Local edits: the new entity's form, the two entities about to be linked, the picked relation.
  const [creating, setCreating] = useState(false)
  const [linking, setLinking] = useState<{ from: string; to: string | null } | null>(null)
  const [edgeId, setEdgeId] = useState<string | null>(null)
  const { proposal, selected, selectedPlaced } = editor
  const onCanvas = [...editor.doc.entities.keys()]
  // The query keeps its own state; the editor only knows whether it is open.
  const queryHost = useRef<QueryHostHandle>(null)
  const [queryOpen, setQueryOpen] = useState(false)
  const canvasKey = onCanvas.join(',')
  const canvasIds = useMemo(() => (canvasKey ? canvasKey.split(',') : []), [canvasKey])
  const canvasSources = useCanvasSources(space.id, onCanvas)
  const placedIn = new Map(canvasSources.data?.map((a) => [a.id, a.entity_ids.length]))
  const browse = useDockSearch(
    space.id,
    (id) => editor.doc.entities.has(id),
    (articleId) => placedIn.get(articleId) ?? 0,
    (hit) => {
      if (hit.kind === 'entity') void editor.place(hit.id)
      else if (hit.kind === 'article') void proposal.fromArticle(hit.id)
      else void proposal.ofType(hit.id)
    }
  )
  const one = selectedPlaced.length === 1 ? selectedPlaced[0] : null
  const empty = editor.doc.entities.size === 0 && !proposal.view && !proposal.looking && !blank

  // The parts of the canvas the bar, panels and dock cover, measured when the camera moves.
  const insets = (): Insets => {
    const box = frame.current!.getBoundingClientRect()
    const rect = (el: HTMLElement | null) => el?.getBoundingClientRect()
    // Where the chrome begins: the bar runs from the rail's edge to the window's.
    const bar = rect(top.current) ?? box
    const shown = (el: HTMLElement | null) => (rect(el)?.width ? rect(el)! : null)
    // On narrow screens the dock sits under the bar instead of at the bottom.
    const dock = rect(bottom.current)
    const dockOnTop = dock && dock.top < (box.top + box.bottom) / 2
    return {
      top: (dockOnTop ? dock.bottom : bar.bottom) - box.top,
      right: box.right - (shown(right.current)?.left ?? bar.right),
      bottom: dock && !dockOnTop ? box.bottom - dock.top : 0,
      left: (shown(left.current)?.right ?? bar.left) - box.left,
    }
  }

  // New ghosts are laid out among the canvas as they would settle once taken, then shown.
  const ghostKey = editor.ghosts.map((g) => g.id).join(',')
  const onPlanned = useEffectEvent((ids: string[], spots: Map<string, Point>) => {
    proposal.respot(spots)
    canvas.current?.reveal(ids)
  })
  useEffect(() => {
    if (!ghostKey) return
    const ids = ghostKey.split(',')
    let current = true
    void canvas.current?.plan(ids).then((spots) => current && onPlanned(ids, spots))
    return () => {
      current = false
    }
  }, [ghostKey])

  const picks = useToolPicking((tool, ids) => {
    const placed = ids.flatMap((id) => editor.doc.entities.get(id) ?? [])
    editor.select(ids)
    if (tool === 'expand') editor.expand(placed[0])
    if (tool === 'mentions') void proposal.mentions(placed[0])
    if (tool === 'common') void proposal.common(placed)
    if (tool === 'path') void proposal.path(placed[0], placed[1])
  })
  const tools = {
    expand: () => picks.start('expand', selected),
    mentions: () => picks.start('mentions', selected),
    common: () => picks.start('common', selected),
    path: () => picks.start('path', selected),
    query: () => queryHost.current?.toggle(selectedPlaced.map((p) => p.node)),
    create: () => setCreating(true),
  }
  const edge = (edgeId && editor.edges.find((e) => e.id === edgeId && !e.ghost)) || null
  const nameOf = (id: string) => editor.doc.entities.get(id)?.node.name ?? id
  // The question's known entities that are on the canvas, which its matches gather round.
  // Answers kept to the analysis are on the canvas already, so they are selected there instead.
  const showQuery = ({ result, known, scope }: QueryAnswer) => {
    if (scope === 'analysis') {
      const found = result.matches.flatMap((m) => Object.values(m).flatMap((id) => id ?? []))
      return editor.select([...new Set(found)])
    }
    void proposal.fromQuery(
      result,
      known.flatMap((id) => editor.doc.entities.get(id) ?? [])
    )
  }
  // Stable for the query host, which must not re-render with the editor; reads the latest.
  const latestShow = useRef(showQuery)
  useLayoutEffect(() => {
    latestShow.current = showQuery
  })
  const onQueryShow = useCallback((answer: QueryAnswer) => latestShow.current(answer), [])
  const onQueryArticle = useCallback((id: string) => setArticle({ id, focusId: null }), [])
  // While a tool waits for entities, a click on one picks it instead of selecting it alone.
  const onSelect = (ids: string[]) => {
    if (ids.length) setEdgeId(null)
    // Linking waits for the second entity; clicking it fills the pair instead of selecting.
    if (linking && !linking.to) {
      const to = ids.find((id) => id !== linking.from)
      if (to) setLinking({ ...linking, to })
      return
    }
    if (!picks.picking) return editor.select(ids)
    const current = picks.picking.ids
    const tapped = ids.find((id) => !current.includes(id)) ?? (ids.length === 1 ? ids[0] : null)
    if (tapped) picks.toggle(tapped)
  }

  useEditorKeys((key) => {
    // The query modal has its own keys and covers the canvas.
    if (queryOpen) return false
    switch (key) {
      case 'search':
        return search.current?.focus()
      case 'expand':
        return tools.expand()
      case 'mentions':
        return tools.mentions()
      case 'common':
        return tools.common()
      case 'path':
        return tools.path()
      case 'type':
        browse.showScope('type')
        return search.current?.focus()
      case 'query':
        return tools.query()
      case 'create':
        return tools.create()

      case 'fit':
        return canvas.current?.fit()
      case 'tidy':
        return void editor.tidy()
      case 'accept':
        if (picks.picking) return picks.go()
        if (!proposal.view) return false
        return editor.acceptAll()
      case 'escape':
        if (picks.picking) return picks.cancel()
        if (linking) return setLinking(null)
        if (proposal.view || proposal.looking || proposal.error) return proposal.dismiss()
        if (edge) return setEdgeId(null)
        return editor.select([])
      case 'remove':
        if (edge && !selected.length) return editor.unlink(edge)
        return editor.remove(selected)
      case 'undo':
        return editor.undo()
      case 'redo':
        return editor.redo()
      case 'selectAll':
        return editor.selectAll()
    }
  })

  const inspector =
    edge && !selected.length ? (
      <EdgePanel
        key={`edge:${edge.id}`}
        edge={edge}
        sourceName={nameOf(edge.source)}
        targetName={nameOf(edge.target)}
        onRetype={(type) => {
          editor.retype(edge, type)
          // A graph relation retyped is hidden and a local one stands in its place.
          if (!edge.local) setEdgeId(null)
        }}
        onRemove={() => editor.unlink(edge)}
        onClose={() => setEdgeId(null)}
      />
    ) : one ? (
      <EntityInspector
        key={`one:${one.node.id}`}
        spaceId={space.id}
        node={one.node}
        onExpand={(g) =>
          editor.expand(one, g && relationGroupKey(g.direction === 'in', g.type, g.label))
        }
        onMentions={() => void proposal.mentions(one)}
        onPath={tools.path}
        onRemove={() => editor.remove([one.node.id])}
        onOpenArticle={(id) => setArticle({ id, focusId: one.node.id })}
        local={one.local}
        overridden={one.overridden}
        onEdit={(fields) => editor.editEntity(one.node.id, fields)}
        onRestore={(field) => editor.restoreField(one.node.id, field)}
        onLink={() => setLinking({ from: one.node.id, to: null })}
      />
    ) : selectedPlaced.length > 1 ? (
      <SelectionInspector
        key="many"
        nodes={selectedPlaced.map((p) => p.node)}
        onCommon={tools.common}
        onTidy={() => void editor.tidy()}
        onPath={tools.path}
        onRemove={() => editor.remove(selected)}
        onDeselect={(id) => editor.select(selected.filter((s) => s !== id))}
      />
    ) : editor.doc.entities.size > 0 ? (
      <SourcesPanel
        key="sources"
        spaceId={space.id}
        entityIds={[...editor.doc.entities.keys()]}
        labelOf={(id) => editor.doc.entities.get(id)?.node.label}
        onHover={editor.setLitArticle}
        onOpen={(id) => setArticle({ id, focusId: null })}
        onAddEntities={(id) => proposal.fromArticle(id)}
      />
    ) : null

  // What the dock opens onto: picking for a tool first, then the search while it has focus,
  // then what the last lookup found.
  const content = linking ? (
    <MapPickBar
      kind="link"
      from={{ id: linking.from, name: nameOf(linking.from) }}
      to={linking.to ? { id: linking.to, name: nameOf(linking.to) } : null}
      pending={false}
      error={null}
      note="Powiązanie zostanie tylko w tej analizie."
      onConfirm={(type) => {
        if (!linking.to || !type) return
        editor.link(linking.from, linking.to, type)
        editor.select([linking.from])
        setLinking(null)
      }}
      onSwap={() => linking.to && setLinking({ from: linking.to, to: linking.from })}
      onCancel={() => setLinking(null)}
    />
  ) : picks.picking ? (
    <PickBar
      tool={picks.picking.tool}
      picked={picks.picking.ids.flatMap((id) => editor.doc.entities.get(id)?.node ?? [])}
      canRun={picks.canRun}
      onRun={picks.go}
      onCancel={picks.cancel}
    />
  ) : browse.open ? (
    <SearchBrowser search={browse} />
  ) : proposal.view || proposal.looking || proposal.error ? (
    <ProposalBar
      view={proposal.view}
      looking={proposal.looking}
      error={proposal.error}
      onGroup={proposal.setGroup}
      onHoverGroup={editor.setLitGroup}
      onMore={proposal.showMore}
      onAcceptAll={editor.acceptAll}
      onDismiss={proposal.dismiss}
    />
  ) : null
  const bar = content && {
    key: linking ? 'link' : picks.picking ? 'pick' : browse.open ? 'search' : 'proposal',
    content,
  }

  // On the body, under the rail, so the map paper fills the window; the page's settling
  // transform would otherwise pin it inside the page. `top-15` is the phone navbar's height,
  // App's `--nav-block`, which doesn't reach outside the app root.
  return createPortal(
    <div
      ref={frame}
      style={{ ['--paper-dot' as string]: inkTint(inkFor(space.id), 14) }}
      className="fixed inset-x-0 top-15 bottom-0 z-0 overflow-hidden sm:top-0"
    >
      <GraphCanvas
        ref={canvas}
        nodes={editor.nodes}
        edges={editor.edges}
        selected={picks.picking ? picks.picking.ids : selected}
        highlight={editor.highlight}
        initialViewport={initial?.viewport}
        onSelect={onSelect}
        onGhostClick={editor.acceptGhost}
        onEdgeClick={setEdgeId}
        onHover={editor.setHoverId}
        onMove={editor.move}
        onViewport={editor.saveViewport}
        insets={insets}
      />
      <AnimatePresence>
        {empty && (
          <EmptyCanvas
            spaceId={space.id}
            onEntity={(node) => editor.place(node.id, node)}
            onArticle={proposal.fromArticle}
            onBlank={() => {
              setBlank(true)
              search.current?.focus()
            }}
          />
        )}
      </AnimatePresence>

      <div className={cn('pointer-events-none absolute inset-0 flex flex-col gap-3', CHROME_INSET)}>
        {/* Dealt onto the paper one after another: bar, dock, then the panels. */}
        <div ref={top} style={{ animationDelay: `${staggerDelay(0)}s` }} className="deck-land">
          <EditorBar
            spaceName={space.name}
            name={editor.name}
            onRename={editor.rename}
            save={editor.save}
            onReload={onReload}
            canUndo={editor.canUndo}
            canRedo={editor.canRedo}
            onUndo={editor.undo}
            onRedo={editor.redo}
            onZoom={(f) => canvas.current?.zoomBy(f)}
            onFit={() => canvas.current?.fit()}
            onExport={editor.doc.entities.size ? editor.exportGraph : undefined}
          />
        </div>
        <WindowLayer
          leftRef={left}
          rightRef={right}
          style={{ animationDelay: `${staggerDelay(2)}s` }}
          className="deck-land hidden min-h-0 flex-1 md:block"
          windows={[
            {
              id: 'layers',
              side: 'left',
              width: 256,
              content:
                editor.types.length > 0 ? (
                  <LayersPanel
                    types={editor.types}
                    total={editor.doc.entities.size}
                    hidden={editor.hidden}
                    onToggle={editor.toggleType}
                    onSelectType={editor.selectType}
                    shape={{
                      lens: editor.lens,
                      onLens: editor.setLens,
                      found: editor.found,
                      nodeOf: (id) => editor.doc.entities.get(id)?.node,
                      onPick: (ids) => {
                        editor.select(ids)
                        canvas.current?.fit(ids)
                      },
                      onHover: editor.setLitIds,
                    }}
                  />
                ) : null,
            },
            {
              id: 'inspector',
              side: 'right',
              width: 320,
              content: inspector && (
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={inspector.key}
                    {...slideFromEnd}
                    className="flex max-h-full min-h-0 w-full"
                  >
                    {inspector}
                  </motion.div>
                </AnimatePresence>
              ),
            },
          ]}
        />
        <div
          ref={bottom}
          style={{ animationDelay: `${staggerDelay(1)}s` }}
          className="deck-land relative z-10 flex justify-center"
        >
          <Dock bar={bar} wide>
            <DockSearch search={browse} inputRef={search} />
            <span className="mx-1 h-6 w-px bg-line" />
            <IconButton
              variant="ghost"
              size="icon-sm"
              label="Nowa encja (N)"
              onClick={tools.create}
            >
              <PlusIcon />
            </IconButton>
            <ToolButton
              label="Rozwiń powiązania"
              short="Rozwiń"
              hotkey="E"
              active={picks.picking?.tool === 'expand'}
              onClick={tools.expand}
            >
              <CircleDotDashedIcon />
            </ToolButton>
            <ToolButton
              label="Wymieniane razem"
              short="Razem"
              hotkey="M"
              active={picks.picking?.tool === 'mentions'}
              onClick={tools.mentions}
            >
              <NewspaperIcon />
            </ToolButton>
            <ToolButton
              label="Co je łączy"
              short="Łączy"
              hotkey="C"
              active={picks.picking?.tool === 'common'}
              onClick={tools.common}
            >
              <BlendIcon />
            </ToolButton>
            <ToolButton
              label="Najkrótsza ścieżka"
              short="Ścieżka"
              hotkey="P"
              active={picks.picking?.tool === 'path'}
              onClick={tools.path}
            >
              <RouteIcon />
            </ToolButton>
            <ToolButton
              label="Szukaj po powiązaniach"
              short="Powiązania"
              hotkey="Q"
              active={queryOpen}
              onClick={tools.query}
            >
              <WaypointsIcon />
            </ToolButton>
            <span className="mx-1 h-6 w-px bg-line" />
            <TidyButton
              label={selectedPlaced.length > 1 ? 'Ułóż zaznaczone' : 'Uporządkuj wszystko'}
              short={selectedPlaced.length > 1 ? 'Zaznaczone' : 'Układ'}
              unavailable={editor.doc.entities.size > 1 ? undefined : 'Najpierw dodaj encje'}
              onTidy={() => void editor.tidy()}
            />
          </Dock>
        </div>
      </div>

      <NodeCreateModal
        open={creating}
        onOpenChange={setCreating}
        title="Nowa encja"
        note="Zostanie tylko w tej analizie; graf przestrzeni się nie zmieni."
        existingLabel="Dodaj tę"
        spaceId={space.id}
        pending={false}
        error={null}
        onSubmit={(fields) => {
          editor.createLocal(fields)
          setCreating(false)
        }}
        onShowExisting={(id) => {
          void editor.place(id)
          setCreating(false)
        }}
      />
      <QueryHost
        ref={queryHost}
        spaceId={space.id}
        canvas={canvasIds}
        onOpenChange={setQueryOpen}
        onShow={onQueryShow}
        onOpenArticle={onQueryArticle}
      />

      <ArticlePreview
        spaceId={space.id}
        articleId={article?.id ?? null}
        focusId={article?.focusId}
        open={article !== null}
        onOpenChange={(open) => !open && setArticle(null)}
      />
    </div>,
    document.body
  )
}
