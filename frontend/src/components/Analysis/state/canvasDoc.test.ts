import { describe, expect, it } from 'vitest'
import type { LoadedNode } from '@/types'
import type { Link } from './canvasDoc'
import {
  addition,
  changed,
  edgeKey,
  linking,
  localAddition,
  override,
  restore,
  retyping,
  shownEdges,
  unlinking,
  lastLabel,
  loadedDoc,
  movement,
  pending,
  redone,
  refreshed,
  removal,
  saved,
  settled,
  undone,
  linkView,
  revealing,
} from './canvasDoc'

const node = (id: string, degree = 1): LoadedNode => ({
  id,
  label: 'OSOBA',
  name: `Osoba ${id}`,
  degree,
  properties: {},
})

const empty = () => loadedDoc([])
const withA = () => changed(empty(), addition([node('a')], [{ x: 1, y: 2 }]), 'Dodano A')
const position = (doc: ReturnType<typeof empty>, id: string) => {
  const p = doc.entities.get(id)
  return p && { x: p.x, y: p.y }
}

describe('loading', () => {
  it('starts with the saved entities and nothing to save', () => {
    const doc = loadedDoc([{ ...node('a'), x: 5, y: 6 }])
    expect(position(doc, 'a')).toEqual({ x: 5, y: 6 })
    expect(doc.dirty.size).toBe(0)
    expect(pending(doc)).toEqual({ place: [], remove: [] })
  })
})

describe('changes and history', () => {
  it('applies a change and marks it to save', () => {
    const doc = withA()
    expect(position(doc, 'a')).toEqual({ x: 1, y: 2 })
    expect(pending(doc)).toEqual({ place: [{ id: 'a', x: 1, y: 2, overrides: {} }], remove: [] })
    expect(lastLabel(doc)).toBe('Dodano A')
  })

  it('ignores an empty change', () => {
    const doc = empty()
    expect(changed(doc, new Map(), 'nic')).toBe(doc)
  })

  it('undo takes the change back and redo puts it again', () => {
    const doc = changed(withA(), movement(withA(), [{ id: 'a', x: 9, y: 9 }]), 'Przesunięto')
    const back = undone(doc)
    expect(position(back, 'a')).toEqual({ x: 1, y: 2 })
    expect(lastLabel(back)).toBe('Dodano A')
    expect(position(redone(back), 'a')).toEqual({ x: 9, y: 9 })
  })

  it('undoing an addition takes the entity off the canvas and saves that', () => {
    const back = undone(withA())
    expect(back.entities.has('a')).toBe(false)
    expect(pending(back)).toEqual({ place: [], remove: ['a'] })
  })

  it('a new change clears what could be redone', () => {
    const back = undone(withA())
    const next = changed(back, addition([node('b')], [{ x: 0, y: 0 }]), 'Dodano B')
    expect(redone(next)).toBe(next)
  })

  it('undo and redo with no history change nothing', () => {
    const doc = empty()
    expect(undone(doc)).toBe(doc)
    expect(redone(doc)).toBe(doc)
  })

  it('keeps at most 100 steps of history', () => {
    let doc = withA()
    for (let i = 0; i < 150; i++)
      doc = changed(doc, movement(doc, [{ id: 'a', x: i, y: i }]), `${i}`)
    expect(doc.past).toHaveLength(100)
  })

  it('removal takes entities off and moving a missing entity does nothing', () => {
    const doc = changed(withA(), removal(['a']), 'Usunięto')
    expect(doc.entities.size).toBe(0)
    expect(movement(doc, [{ id: 'a', x: 1, y: 1 }]).size).toBe(0)
  })
})

describe('saving', () => {
  it('forgets what a save sent', () => {
    const doc = withA()
    expect(saved(doc, new Map(doc.dirty)).dirty.size).toBe(0)
  })

  it('keeps a change made while the save was on its way', () => {
    const doc = withA()
    const sent = new Map(doc.dirty)
    const meanwhile = changed(doc, movement(doc, [{ id: 'a', x: 7, y: 7 }]), 'Przesunięto')
    const after = saved(meanwhile, sent)
    expect(pending(after)).toEqual({ place: [{ id: 'a', x: 7, y: 7, overrides: {} }], remove: [] })
  })

  it('fresher node data is neither saved nor undoable', () => {
    const doc = saved(withA(), new Map(withA().dirty))
    const fresh = refreshed(doc, [node('a', 5)])
    expect(fresh.entities.get('a')!.node.degree).toBe(5)
    expect(fresh.dirty.size).toBe(0)
    expect(fresh.past).toBe(doc.past)
    expect(refreshed(fresh, [node('a', 5)])).toBe(fresh)
  })
})

describe('settled layout', () => {
  it('folds where entities settled into the change that added them', () => {
    const doc = settled(withA(), [{ id: 'a', x: 50, y: 60 }])
    expect(position(doc, 'a')).toEqual({ x: 50, y: 60 })
    expect(doc.past).toHaveLength(1)
    // Redo after undo puts the entity where it settled, not where it was first dropped.
    expect(position(redone(undone(doc)), 'a')).toEqual({ x: 50, y: 60 })
    expect(pending(doc).place).toEqual([{ id: 'a', x: 50, y: 60, overrides: {} }])
  })
})

describe('local edits', () => {
  const fields = { name: 'Hipoteza', label: 'OSOBA', description: null, aliases: [] }
  const withLocal = () => {
    const doc = withA()
    const added = localAddition(fields, { x: 0, y: 0 })
    const id = [...added.keys()][0]
    const linked = changed(
      changed(doc, added, 'Dodano'),
      new Map(),
      'Połączono',
      linking({ id: 'local:e1', source: id, target: 'a', type: 'ZNA' })
    )
    return { doc: linked, id }
  }

  it('overrides a field of a graph entity, then restores it', () => {
    const doc = changed(
      withA(),
      override(withA(), 'a', { ...fields, name: 'X', label: 'OSOBA' }),
      'Zmieniono'
    )
    const placed = doc.entities.get('a')!
    expect(placed.node.name).toBe('X')
    expect(placed.overridden).toEqual(['name'])
    expect(pending(doc).place[0].overrides).toEqual({ name: 'X' })

    const back = changed(doc, restore(doc, 'a', 'name'), 'Przywrócono')
    expect(back.entities.get('a')!.node.name).toBe('Osoba a')
    expect(pending(back).place[0].overrides).toEqual({})
  })

  it('sends a local entity with its fields', () => {
    const { doc, id } = withLocal()
    const sent = pending(doc)
    expect(id.startsWith('local:')).toBe(true)
    expect(sent.place.find((p) => p.id === id)?.local).toEqual(fields)
    expect(sent.edges_add).toEqual([{ id: 'local:e1', source: id, target: 'a', type: 'ZNA' }])
  })

  it('undoLocalEntityTakesItsEdges', () => {
    const { doc, id } = withLocal()
    const gone = changed(doc, removal([id]), 'Usunięto')
    expect(gone.entities.has(id)).toBe(false)
    expect(gone.links.has('local:e1')).toBe(false)
    expect(pending(saved(gone, new Map(doc.dirty)))).toMatchObject({
      remove: [id],
      edges_remove: ['local:e1'],
    })
    const back = undone(gone)
    expect(back.entities.has(id)).toBe(true)
    expect(back.links.has('local:e1')).toBe(true)
    expect(redone(back).links.has('local:e1')).toBe(false)
  })

  it('hides a graph relation and brings it back on undo', () => {
    const edge = { id: 'r1', source: 'a', target: 'b', type: 'ZNA' }
    const doc = changed(withA(), addition([node('b')], [{ x: 0, y: 0 }]), 'Dodano B')
    const hidden = changed(doc, new Map(), 'Ukryto', unlinking(edge))
    const key = edgeKey(edge)
    expect(shownEdges(hidden, [edge])).toEqual([])
    expect(pending(hidden).hide).toEqual([key])
    const back = undone(hidden)
    expect(shownEdges(back, [edge])).toEqual([edge])
    expect(pending(saved(back, new Map(hidden.dirty))).unhide).toEqual([key])
  })

  it('retyping a graph relation hides it and adds a local one in one step', () => {
    const edge = { id: 'r1', source: 'a', target: 'b', type: 'ZNA' }
    const doc = changed(withA(), addition([node('b')], [{ x: 0, y: 0 }]), 'Dodano B')
    const retyped = changed(doc, new Map(), 'Zmieniono typ', retyping(edge, 'LUBI'))
    const shown = shownEdges(retyped, [edge])
    expect(shown).toHaveLength(1)
    expect(shown[0]).toMatchObject({ source: 'a', target: 'b', type: 'LUBI', local: true })
    expect(shownEdges(undone(retyped), [edge])).toEqual([edge])
  })

  it('localEdgesShownOnlyBetweenPlacedEntities', () => {
    const { doc } = withLocal()
    expect(shownEdges(doc, [])).toHaveLength(1)
    const without = changed(doc, removal(['a']), 'Usunięto A')
    expect(shownEdges(without, [])).toEqual([])
    expect(shownEdges(undone(without), [])).toHaveLength(1)
  })

  it('loads overrides, local entities, local relations and hidden ones', () => {
    const doc = loadedDoc(
      [
        {
          ...node('a'),
          name: 'X',
          x: 0,
          y: 0,
          overridden: ['name'],
          original: { name: 'Osoba a' },
        },
        { ...node('local:1'), x: 1, y: 1, local: true },
      ],
      [{ id: 'local:e1', source: 'local:1', target: 'a', type: 'ZNA', local: true }],
      ['a|ZNA|b']
    )
    expect(doc.entities.get('a')!.overridden).toEqual(['name'])
    expect(doc.links.get('local:e1')).toMatchObject({ type: 'ZNA' })
    expect(doc.links.get('a|ZNA|b')).toBe('hidden')
    expect(doc.dirty.size).toBe(0)
  })
})

describe('review fixes', () => {
  it('undoing the first override of an added entity sends the override away', () => {
    const fields = { name: 'X', label: 'OSOBA', description: null, aliases: [] }
    const doc = changed(withA(), override(withA(), 'a', fields), 'Zmieniono')
    const back = undone(doc)
    expect(pending(saved(back, new Map())).place[0].overrides).toEqual({})
  })
})

describe('linkView', () => {
  it('splits the links into hidden graph relations and local ones for a path search', () => {
    const local = { id: 'local:e', source: 'a', target: 'b', type: 'ZNA' }
    const links = new Map<string, Link>([
      ['a|GRA_W|c', 'hidden'],
      ['local:e', local],
    ])
    expect(linkView(links)).toEqual({ hidden: ['a|GRA_W|c'], extra: [local] })
  })
})

describe('revealing', () => {
  const ab = { id: 'g1', source: 'a', target: 'b', type: 'GRA_W' }
  const cd = { id: 'g2', source: 'c', target: 'd', type: 'GRA_W' }

  it('shows again a hidden relation that brings an entity taken from a proposal', () => {
    const doc = loadedDoc([{ ...node('a'), x: 0, y: 0 }], [], [edgeKey(ab), edgeKey(cd)])
    const next = changed(
      doc,
      addition([node('b')], [{ x: 1, y: 1 }]),
      'Dodano',
      revealing(doc, [ab, cd], ['b'])
    )
    expect(shownEdges(next, [ab, cd])).toEqual([ab])
    expect(pending(next).unhide).toEqual([edgeKey(ab)])
    expect(shownEdges(undone(next), [ab, cd])).toEqual([])
  })
})
