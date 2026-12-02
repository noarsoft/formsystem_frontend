import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { RELATION_TYPES } from './moduleModel'
import type { ModuleRelation } from './moduleModel'

const NODE_WIDTH = 180
const NODE_HEIGHT = 64

export interface GraphNode {
  key: string
  name: string
  x: number
  y: number
}

interface FormGraphProps {
  nodes: GraphNode[]
  relations: ModuleRelation[]
  selectedKey: string | null
  selectedRelation: string | null
  onSelect: (key: string | null) => void
  onSelectRelation: (id: string) => void
  onMove: (key: string, x: number, y: number) => void
  // Dragging from a node's handle onto another node.
  onConnect: (from: string, to: string) => void
}

const labelOf = (type: ModuleRelation['type']) => RELATION_TYPES.find((item) => item.type === type)?.label ?? type

// Where the line from the centre of `node` towards (tx, ty) leaves the node's box.
function edgePoint(node: GraphNode, tx: number, ty: number) {
  const cx = node.x + NODE_WIDTH / 2
  const cy = node.y + NODE_HEIGHT / 2
  const dx = tx - cx
  const dy = ty - cy
  if (dx === 0 && dy === 0) return { x: cx, y: cy }
  const scale = Math.min(dx === 0 ? Infinity : NODE_WIDTH / 2 / Math.abs(dx), dy === 0 ? Infinity : NODE_HEIGHT / 2 / Math.abs(dy))
  return { x: cx + dx * scale, y: cy + dy * scale }
}

// Forms as nodes on a canvas: drag a node to move it, drag from its ● handle onto another node
// to relate them, click a relation's label to select it.
export default function FormGraph({
  nodes, relations, selectedKey, selectedRelation, onSelect, onSelectRelation, onMove, onConnect,
}: FormGraphProps) {
  const canvas = useRef<HTMLDivElement>(null)
  // A node being dragged (its position until the pointer is released) / a link being drawn.
  const [drag, setDrag] = useState<{ key: string, x: number, y: number, grabX: number, grabY: number } | null>(null)
  const [link, setLink] = useState<{ from: string, x: number, y: number } | null>(null)

  const place = (node: GraphNode): GraphNode => (drag?.key === node.key ? { ...node, x: drag.x, y: drag.y } : node)
  const placed = nodes.map(place)
  const byKey = new Map(placed.map((node) => [node.key, node]))
  const linkFrom = link ? byKey.get(link.from) : undefined
  const linkStart = link && linkFrom ? edgePoint(linkFrom, link.x, link.y) : undefined

  const local = (event: PointerEvent) => {
    const box = canvas.current?.getBoundingClientRect()
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }
  }

  const startDrag = (event: PointerEvent<HTMLDivElement>, node: GraphNode) => {
    if (event.button !== 0) return
    const point = local(event)
    event.currentTarget.setPointerCapture(event.pointerId)
    onSelect(node.key)
    setDrag({ key: node.key, x: node.x, y: node.y, grabX: point.x - node.x, grabY: point.y - node.y })
  }
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag) return
    const point = local(event)
    setDrag({ ...drag, x: Math.max(0, point.x - drag.grabX), y: Math.max(0, point.y - drag.grabY) })
  }
  const endDrag = () => {
    if (!drag) return
    const node = nodes.find((candidate) => candidate.key === drag.key)
    if (node && (node.x !== drag.x || node.y !== drag.y)) onMove(drag.key, drag.x, drag.y)
    setDrag(null)
  }

  const startLink = (event: PointerEvent<HTMLSpanElement>, key: string) => {
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    setLink({ from: key, ...local(event) })
  }
  const moveLink = (event: PointerEvent<HTMLSpanElement>) => {
    if (link) setLink({ ...link, ...local(event) })
  }
  const endLink = (event: PointerEvent<HTMLSpanElement>) => {
    if (!link) return
    const target = event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY)?.closest('[data-form-key]')
    const to = target?.getAttribute('data-form-key')
    if (to && to !== link.from) onConnect(link.from, to)
    setLink(null)
  }

  const height = Math.max(420, ...placed.map((node) => node.y + NODE_HEIGHT + 60))

  return (
    <div ref={canvas} className="fg-canvas" style={{ height }} onClick={() => onSelect(null)}>
      <svg className="fg-edges" width="100%" height={height} aria-hidden="true">
        <defs>
          <marker id="fg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-text-muted)" />
          </marker>
        </defs>
        {relations.map((relation) => {
          const from = byKey.get(relation.from)
          const to = byKey.get(relation.to)
          if (!from || !to) return null
          const a = edgePoint(from, to.x + NODE_WIDTH / 2, to.y + NODE_HEIGHT / 2)
          const b = edgePoint(to, from.x + NODE_WIDTH / 2, from.y + NODE_HEIGHT / 2)
          const selected = relation.id === selectedRelation
          return (
            <g key={relation.id} className={`fg-edge${selected ? ' selected' : ''}`}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} markerEnd="url(#fg-arrow)" />
            </g>
          )
        })}
        {link && linkStart && (
          <line className="fg-link-draft" x1={linkStart.x} y1={linkStart.y} x2={link.x} y2={link.y} />
        )}
      </svg>

      {relations.map((relation) => {
        const from = byKey.get(relation.from)
        const to = byKey.get(relation.to)
        if (!from || !to) return null
        const x = (from.x + to.x) / 2 + NODE_WIDTH / 2
        const y = (from.y + to.y) / 2 + NODE_HEIGHT / 2
        return (
          <button
            key={relation.id}
            type="button"
            className={`fg-edge-label${relation.id === selectedRelation ? ' selected' : ''}`}
            style={{ left: x, top: y }}
            aria-label={`ความสัมพันธ์ ${relation.from} ไป ${relation.to} ${labelOf(relation.type)}`}
            onClick={(event) => {
              event.stopPropagation()
              onSelectRelation(relation.id)
            }}
          >
            {labelOf(relation.type)}
          </button>
        )
      })}

      {placed.map((node) => (
        <div
          key={node.key}
          data-form-key={node.key}
          className={`fg-node${node.key === selectedKey ? ' selected' : ''}${link && link.from !== node.key ? ' can-link' : ''}`}
          style={{ left: node.x, top: node.y, width: NODE_WIDTH, height: NODE_HEIGHT }}
          onPointerDown={(event) => startDrag(event, node)}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="fg-node-name" title={node.name}>{node.name}</div>
          <code className="fg-node-key">{node.key}</code>
          <span
            className="fg-handle"
            role="button"
            aria-label={`ลากจาก ${node.key} ไปยังฟอร์มอื่นเพื่อเชื่อมความสัมพันธ์`}
            title="ลากไปวางบนฟอร์มอื่นเพื่อเชื่อม"
            onPointerDown={(event) => startLink(event, node.key)}
            onPointerMove={moveLink}
            onPointerUp={endLink}
            onPointerCancel={() => setLink(null)}
          />
        </div>
      ))}
      {nodes.length === 0 && <p className="fg-empty">ยังไม่มีฟอร์มในโมดูลนี้ กด "เพิ่มฟอร์ม" เพื่อเริ่ม</p>}
    </div>
  )
}
