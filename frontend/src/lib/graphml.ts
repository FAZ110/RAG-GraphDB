import type { LoadedEdge } from '@/types'

interface GraphmlNode {
  id: string
  name: string
  label: string
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

// XML 1.0 has no way to write most control characters, and one would make the file unreadable.
const xml = (text: string) =>
  text.replace(/[\p{Cc}￾￿]/gu, ' ').replace(/[&<>"]/g, (c) => ESCAPES[c])

/** Gephi takes the attributes named `label` as the captions of nodes and edges. */
export function graphml(nodes: readonly GraphmlNode[], edges: readonly LoadedEdge[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<graphml xmlns="http://graphml.graphdrawing.org/xmlns">',
    '<key id="label" for="node" attr.name="label" attr.type="string"/>',
    '<key id="kind" for="node" attr.name="type" attr.type="string"/>',
    '<key id="edgelabel" for="edge" attr.name="label" attr.type="string"/>',
    '<graph edgedefault="directed">',
    ...nodes.map(
      (n) =>
        `<node id="${xml(n.id)}"><data key="label">${xml(n.name || n.id)}</data><data key="kind">${xml(n.label)}</data></node>`
    ),
    ...edges.map(
      (e) =>
        `<edge id="${xml(e.id)}" source="${xml(e.source)}" target="${xml(e.target)}"><data key="edgelabel">${xml(e.type)}</data></edge>`
    ),
    '</graph>',
    '</graphml>',
  ].join('\n')
}

export function downloadGraphml(
  name: string,
  nodes: readonly GraphmlNode[],
  edges: readonly LoadedEdge[]
) {
  const url = URL.createObjectURL(new Blob([graphml(nodes, edges)], { type: 'application/xml' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.graphml`
  link.click()
  // Revoked later, as some browsers start the download only after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
