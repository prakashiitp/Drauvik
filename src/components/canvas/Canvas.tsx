import { useRef, useState, type PointerEvent } from 'react'
import type { CanvasElement, Point, ToolId } from '../../types/editor'
import { useEditorStore } from '../../store/editorStore'

const style = { stroke: '#5b5ce2', strokeWidth: 2, fill: 'rgba(91, 92, 226, 0.08)', opacity: 1 }
type Draft = { tool: Exclude<ToolId, 'select' | 'text'>; start: Point; points: Point[] }

function makeId() {
  return 'element-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8)
}

function normalize(start: Point, end: Point) {
  return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) }
}

function renderElement(element: CanvasElement) {
  if (element.type === 'rectangle') return <rect key={element.id} {...element} rx="4" />
  if (element.type === 'ellipse') return <ellipse key={element.id} cx={element.x + element.width / 2} cy={element.y + element.height / 2} rx={element.width / 2} ry={element.height / 2} fill={element.fill} stroke={element.stroke} strokeWidth={element.strokeWidth} />
  if (element.type === 'diamond') {
    const points = element.x + element.width / 2 + ',' + element.y + ' ' + (element.x + element.width) + ',' + (element.y + element.height / 2) + ' ' + (element.x + element.width / 2) + ',' + (element.y + element.height) + ' ' + element.x + ',' + (element.y + element.height / 2)
    return <polygon key={element.id} points={points} fill={element.fill} stroke={element.stroke} strokeWidth={element.strokeWidth} />
  }
  if (element.type === 'image') return <image key={element.id} href={element.src} x={element.x} y={element.y} width={element.width} height={element.height} />
  if (element.type === 'text') return <text key={element.id} x={element.x} y={element.y} fill={element.stroke} fontSize={element.fontSize} fontFamily="DM Sans, sans-serif">{element.text}</text>
  if (element.type === 'draw') return <polyline key={element.id} points={element.points.map((point) => point.x + ',' + point.y).join(' ')} fill="none" stroke={element.stroke} strokeWidth={element.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  return <line key={element.id} x1={element.x} y1={element.y} x2={element.x2} y2={element.y2} stroke={element.stroke} strokeWidth={element.strokeWidth} strokeLinecap="round" markerEnd={element.type === 'arrow' ? 'url(#arrowhead)' : undefined} />
}

function draftElement(draft: Draft): CanvasElement | null {
  const end = draft.points[draft.points.length - 1]
  if (!end) return null
  if (draft.tool === 'draw') return { id: 'draft', type: 'draw', points: draft.points, ...style }
  if (draft.tool === 'line' || draft.tool === 'arrow') return { id: 'draft', type: draft.tool, x: draft.start.x, y: draft.start.y, x2: end.x, y2: end.y, ...style }
  return { id: 'draft', type: draft.tool, ...normalize(draft.start, end), ...style }
}

export function Canvas() {
  const activeTool = useEditorStore((state) => state.activeTool)
  const elements = useEditorStore((state) => state.elements)
  const addElement = useEditorStore((state) => state.addElement)
  const svgRef = useRef<SVGSVGElement>(null)
  const [draft, setDraft] = useState<Draft | null>(null)

  const pointFromEvent = (event: PointerEvent<SVGSVGElement>): Point => {
    const bounds = svgRef.current!.getBoundingClientRect()
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
  }

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (activeTool === 'select') return
    const point = pointFromEvent(event)
    if (activeTool === 'text') {
      const text = window.prompt('Enter text')
      if (text?.trim()) addElement({ id: makeId(), type: 'text', x: point.x, y: point.y, text: text.trim(), fontSize: 20, ...style })
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDraft({ tool: activeTool, start: point, points: [point] })
  }

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!draft) return
    const point = pointFromEvent(event)
    setDraft({ ...draft, points: draft.tool === 'draw' ? [...draft.points, point] : [point] })
  }

  const handlePointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (!draft) return
    const point = pointFromEvent(event)
    const finalDraft = { ...draft, points: draft.tool === 'draw' ? [...draft.points, point] : [point] }
    const element = draftElement(finalDraft)
    if (element && (finalDraft.tool === 'draw' || finalDraft.points[0].x !== finalDraft.start.x || finalDraft.points[0].y !== finalDraft.start.y)) addElement({ ...element, id: makeId() })
    setDraft(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  const preview = draft ? draftElement(draft) : null
  return <section className="canvas" aria-label="Whiteboard canvas">
    <svg ref={svgRef} className="drawing-surface" onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={() => setDraft(null)}>
      <defs><marker id="arrowhead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8" fill="none" stroke="#5b5ce2" strokeWidth="1.5" /></marker></defs>
      {elements.map(renderElement)}
      {preview && renderElement(preview)}
    </svg>
    {elements.length === 0 && !draft && <div className="canvas-center-mark" aria-hidden="true"><span>Start drawing</span><small>Select a tool to begin</small></div>}
  </section>
}
