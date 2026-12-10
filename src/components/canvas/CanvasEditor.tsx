import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import rough from 'roughjs/bin/rough'
import type { CanvasElement, ElementBinding, Point, ToolId } from '../../types/editor'
import { useEditorStore } from '../../store/editorStore'

const defaultStyle = { stroke: '#5b5ce2', strokeWidth: 2, fill: 'rgba(91, 92, 226, 0.08)', opacity: 1, strokeStyle: 'solid' as const, roughness: 0, fontFamily: 'DM Sans', fontSize: 20, textAlign: 'left' as const, locked: false, visible: true, rotation: 0 }
type Draft = { tool: Exclude<ToolId, 'select' | 'text'>; start: Point; points: Point[] }
type Bounds = { x: number; y: number; width: number; height: number }
type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
type Interaction = { kind: 'move' | 'resize' | 'rotate' | 'endpoint'; start: Point; originals: CanvasElement[]; initialElements: CanvasElement[]; handle?: Handle; endpoint?: 'start' | 'end'; bounds: Bounds }

const makeId = () => 'element-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8)
const normalize = (start: Point, end: Point) => ({ x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) })
const capturePointer = (element: Element | null, pointerId: number) => { try { element?.setPointerCapture(pointerId) } catch { /* Synthetic events and cancelled touches may not have an active pointer. */ } }

function getBounds(element: CanvasElement): Bounds {
  if (element.type === 'draw') {
    const xs = element.points.map((point) => point.x), ys = element.points.map((point) => point.y)
    const x = Math.min(...xs), y = Math.min(...ys)
    return { x, y, width: Math.max(1, Math.max(...xs) - x), height: Math.max(1, Math.max(...ys) - y) }
  }
  if (element.type === 'line' || element.type === 'arrow') {
    const x = Math.min(element.x, element.x2), y = Math.min(element.y, element.y2)
    return { x, y, width: Math.max(1, Math.abs(element.x2 - element.x)), height: Math.max(1, Math.abs(element.y2 - element.y)) }
  }
  if (element.type === 'text') return { x: element.x, y: element.y - element.fontSize, width: Math.max(8, element.text.length * element.fontSize * .6), height: element.fontSize * 1.25 }
  if ('width' in element) return { x: element.x, y: element.y, width: Math.max(1, element.width), height: Math.max(1, element.height) }
  return { x: element.x, y: element.y, width: 8, height: 8 }
}

function unionBounds(elements: CanvasElement[]): Bounds | null {
  if (!elements.length) return null
  const bounds = elements.map(getBounds)
  const x = Math.min(...bounds.map((bound) => bound.x)), y = Math.min(...bounds.map((bound) => bound.y))
  const right = Math.max(...bounds.map((bound) => bound.x + bound.width)), bottom = Math.max(...bounds.map((bound) => bound.y + bound.height))
  return { x, y, width: right - x, height: bottom - y }
}

function translate(element: CanvasElement, dx: number, dy: number): CanvasElement {
  if (element.type === 'draw') return { ...element, points: element.points.map((point) => ({ x: point.x + dx, y: point.y + dy })) }
  if (element.type === 'line' || element.type === 'arrow') return { ...element, x: element.x + dx, y: element.y + dy, x2: element.x2 + dx, y2: element.y2 + dy }
  return { ...element, x: element.x + dx, y: element.y + dy }
}

function rotatePoint(point: Point, center: Point, angle: number): Point { const radians = angle * Math.PI / 180, cos = Math.cos(radians), sin = Math.sin(radians); return { x: center.x + (point.x - center.x) * cos - (point.y - center.y) * sin, y: center.y + (point.x - center.x) * sin + (point.y - center.y) * cos } }
function rotateElement(element: CanvasElement, center: Point, angle: number): CanvasElement {
  if (element.type === 'draw') return { ...element, points: element.points.map((point) => rotatePoint(point, center, angle)), rotation: 0 }
  if (element.type === 'line' || element.type === 'arrow') { const start = rotatePoint({ x: element.x, y: element.y }, center, angle), end = rotatePoint({ x: element.x2, y: element.y2 }, center, angle); return { ...element, x: start.x, y: start.y, x2: end.x, y2: end.y, rotation: 0 } }
  if (element.type === 'text') { const point = rotatePoint({ x: element.x, y: element.y }, center, angle); return { ...element, x: point.x, y: point.y, rotation: (element.rotation ?? 0) + angle } }
  if ('width' in element) { const point = rotatePoint({ x: element.x + element.width / 2, y: element.y + element.height / 2 }, center, angle); return { ...element, x: point.x - element.width / 2, y: point.y - element.height / 2, rotation: (element.rotation ?? 0) + angle } }
  return element
}
function translateWithBindings(element: CanvasElement, dx: number, dy: number, movedIds: string[]): CanvasElement {
  const moved = translate(element, dx, dy)
  if (element.type !== 'arrow') return moved
  const bindingId = (binding: string | { elementId: string } | undefined) => typeof binding === 'string' ? binding : binding?.elementId
  return { ...element, x: element.startBinding && movedIds.includes(bindingId(element.startBinding) ?? '') ? element.x + dx : element.x, y: element.startBinding && movedIds.includes(bindingId(element.startBinding) ?? '') ? element.y + dy : element.y, x2: element.endBinding && movedIds.includes(bindingId(element.endBinding) ?? '') ? element.x2 + dx : element.x2, y2: element.endBinding && movedIds.includes(bindingId(element.endBinding) ?? '') ? element.y2 + dy : element.y2 }
}

function perimeterAnchor(point: Point, element: CanvasElement): Point | undefined {
  if (!['rectangle', 'ellipse', 'diamond', 'image'].includes(element.type)) return undefined
  const bounds = getBounds(element), center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }, dx = point.x - center.x, dy = point.y - center.y
  if (Math.abs(dx) < .001 && Math.abs(dy) < .001) return { x: center.x, y: bounds.y }
  let scale = 1
  if (element.type === 'ellipse') scale = 1 / Math.sqrt((dx * dx) / ((bounds.width / 2) ** 2) + (dy * dy) / ((bounds.height / 2) ** 2))
  else if (element.type === 'diamond') scale = 1 / (Math.abs(dx) / (bounds.width / 2) + Math.abs(dy) / (bounds.height / 2))
  else scale = Math.min((bounds.width / 2) / Math.max(Math.abs(dx), .001), (bounds.height / 2) / Math.max(Math.abs(dy), .001))
  return { x: center.x + dx * scale, y: center.y + dy * scale }
}
function findBinding(point: Point, elements: CanvasElement[], excludeId: string): { binding: ElementBinding; point: Point } | undefined {
  let nearest: { binding: ElementBinding; point: Point; distance: number } | undefined
  elements.filter((item) => item.id !== excludeId && item.visible !== false && !item.locked).forEach((item) => { const anchor = perimeterAnchor(point, item); if (!anchor) return; const distance = Math.hypot(anchor.x - point.x, anchor.y - point.y); if (distance <= 24 && (!nearest || distance < nearest.distance)) nearest = { binding: { elementId: item.id, anchor }, point: anchor, distance } })
  return nearest ? { binding: nearest.binding, point: nearest.point } : undefined
}
function attachBindings(element: CanvasElement, elements: CanvasElement[], start: Point, end: Point): CanvasElement {
  if (element.type !== 'arrow') return element
  const startMatch = findBinding(start, elements, element.id), endMatch = findBinding(end, elements, element.id)
  return { ...element, x: startMatch?.point.x ?? element.x, y: startMatch?.point.y ?? element.y, x2: endMatch?.point.x ?? element.x2, y2: endMatch?.point.y ?? element.y2, startBinding: startMatch?.binding, endBinding: endMatch?.binding }
}

function resizeElement(element: CanvasElement, oldBounds: Bounds, newBounds: Bounds): CanvasElement {
  const sx = newBounds.width / oldBounds.width, sy = newBounds.height / oldBounds.height
  const mapPoint = (point: Point): Point => ({ x: newBounds.x + (point.x - oldBounds.x) * sx, y: newBounds.y + (point.y - oldBounds.y) * sy })
  if (element.type === 'draw') return { ...element, points: element.points.map(mapPoint) }
  if (element.type === 'line' || element.type === 'arrow') {
    const start = mapPoint({ x: element.x, y: element.y }), end = mapPoint({ x: element.x2, y: element.y2 })
    return { ...element, x: start.x, y: start.y, x2: end.x, y2: end.y }
  }
  if (element.type === 'text') return { ...element, x: newBounds.x + (element.x - oldBounds.x) * sx, y: newBounds.y + (element.y - oldBounds.y) * sy, fontSize: Math.max(8, element.fontSize * Math.min(sx, sy)) }
  if ('width' in element) return { ...element, x: newBounds.x + (element.x - oldBounds.x) * sx, y: newBounds.y + (element.y - oldBounds.y) * sy, width: element.width * sx, height: element.height * sy }
  return element
}

export function renderElement(element: CanvasElement) {
  const common = { 'data-element-id': element.id, opacity: element.opacity }
  const dash = element.strokeStyle === 'dashed' ? '8 6' : element.strokeStyle === 'dotted' ? '2 5' : undefined
  if (element.type === 'rectangle') return <rect key={element.id} {...common} x={element.x} y={element.y} width={element.width} height={element.height} rx="4" fill={element.fill} stroke={element.stroke} strokeWidth={element.strokeWidth} strokeDasharray={dash} transform={element.rotation ? 'rotate(' + element.rotation + ' ' + (element.x + element.width / 2) + ' ' + (element.y + element.height / 2) + ')' : undefined} />
  if (element.type === 'ellipse') return <ellipse key={element.id} {...common} cx={element.x + element.width / 2} cy={element.y + element.height / 2} rx={element.width / 2} ry={element.height / 2} fill={element.fill} stroke={element.stroke} strokeWidth={element.strokeWidth} strokeDasharray={dash} transform={element.rotation ? 'rotate(' + element.rotation + ' ' + (element.x + element.width / 2) + ' ' + (element.y + element.height / 2) + ')' : undefined} />
  if (element.type === 'diamond') {
    const points = element.x + element.width / 2 + ',' + element.y + ' ' + (element.x + element.width) + ',' + (element.y + element.height / 2) + ' ' + (element.x + element.width / 2) + ',' + (element.y + element.height) + ' ' + element.x + ',' + (element.y + element.height / 2)
    return <polygon key={element.id} {...common} points={points} fill={element.fill} stroke={element.stroke} strokeWidth={element.strokeWidth} strokeDasharray={dash} transform={element.rotation ? 'rotate(' + element.rotation + ' ' + (element.x + element.width / 2) + ' ' + (element.y + element.height / 2) + ')' : undefined} />
  }
  if (element.type === 'image') return <image key={element.id} {...common} href={element.src} x={element.x} y={element.y} width={element.width} height={element.height} preserveAspectRatio="none" />
  if (element.type === 'text') return <text key={element.id} {...common} x={element.x} y={element.y} fill={element.stroke} fontSize={element.fontSize ?? 20} fontFamily={(element.fontFamily ?? 'DM Sans') + ', sans-serif'} textAnchor={element.textAlign === 'center' ? 'middle' : element.textAlign === 'right' ? 'end' : 'start'} transform={element.rotation ? 'rotate(' + element.rotation + ' ' + element.x + ' ' + element.y + ')' : undefined}>{element.text}</text>
  if (element.type === 'draw') return <polyline key={element.id} {...common} points={element.points.map((point) => point.x + ',' + point.y).join(' ')} fill="none" stroke={element.stroke} strokeWidth={element.strokeWidth} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" />
  return <line key={element.id} {...common} x1={element.x} y1={element.y} x2={element.x2} y2={element.y2} stroke={element.stroke} strokeWidth={element.strokeWidth} strokeDasharray={dash} strokeLinecap="round" markerEnd={element.type === 'arrow' ? 'url(#arrowhead)' : undefined} />
}

function renderNativeElement(element: CanvasElement) {
  const common = { 'data-element-id': element.id, opacity: element.opacity }
  if (element.type === 'image') return <image key={element.id} {...common} href={element.src} x={element.x} y={element.y} width={element.width} height={element.height} preserveAspectRatio="none" transform={element.rotation ? 'rotate(' + element.rotation + ' ' + (element.x + element.width / 2) + ' ' + (element.y + element.height / 2) + ')' : undefined} />
  if (element.type === 'text') return <text key={element.id} {...common} x={element.x} y={element.y} fill={element.stroke} fontSize={element.fontSize ?? 20} fontFamily={(element.fontFamily ?? 'DM Sans') + ', sans-serif'} textAnchor={element.textAlign === 'center' ? 'middle' : element.textAlign === 'right' ? 'end' : 'start'} transform={element.rotation ? 'rotate(' + element.rotation + ' ' + element.x + ' ' + element.y + ')' : undefined}>{element.text.split('\n').map((line, index) => <tspan key={index} x={element.x} dy={index === 0 ? 0 : (element.fontSize ?? 20) * 1.25}>{line || ' '}</tspan>)}</text>
  return null
}

function roughOptions(element: CanvasElement) {
  return { stroke: element.stroke, strokeWidth: element.strokeWidth, roughness: element.roughness ?? 0, fill: element.fill === 'transparent' ? undefined : element.fill, fillStyle: 'solid' as const, strokeLineDash: element.strokeStyle === 'dashed' ? [8, 6] : element.strokeStyle === 'dotted' ? [2, 5] : undefined }
}

function drawRoughElement(generator: ReturnType<typeof rough.svg>, element: CanvasElement) {
  const options = roughOptions(element), group = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  group.setAttribute('data-element-id', element.id); group.setAttribute('opacity', String(element.opacity)); if (element.rotation && 'width' in element) group.setAttribute('transform', 'rotate(' + element.rotation + ' ' + (element.x + element.width / 2) + ' ' + (element.y + element.height / 2) + ')'); if (element.rotation && element.type === 'text') group.setAttribute('transform', 'rotate(' + element.rotation + ' ' + element.x + ' ' + element.y + ')')
  if (element.type === 'rectangle') group.append(generator.rectangle(element.x, element.y, element.width, element.height, options))
  else if (element.type === 'ellipse') group.append(generator.ellipse(element.x + element.width / 2, element.y + element.height / 2, element.width, element.height, options))
  else if (element.type === 'diamond') group.append(generator.polygon([[element.x + element.width / 2, element.y], [element.x + element.width, element.y + element.height / 2], [element.x + element.width / 2, element.y + element.height], [element.x, element.y + element.height / 2]], options))
  else if (element.type === 'draw') group.append(generator.linearPath(element.points.map((point) => [point.x, point.y]), options))
  else if (element.type === 'line' || element.type === 'arrow') { group.append(generator.line(element.x, element.y, element.x2, element.y2, options)); if (element.type === 'arrow') { const angle = Math.atan2(element.y2 - element.y, element.x2 - element.x), size = 10; group.append(generator.line(element.x2, element.y2, element.x2 - Math.cos(angle - .45) * size, element.y2 - Math.sin(angle - .45) * size, options)); group.append(generator.line(element.x2, element.y2, element.x2 - Math.cos(angle + .45) * size, element.y2 - Math.sin(angle + .45) * size, options)) } }
  return group
}

function selectionOverlay(bounds: Bounds, onHandleDown: (handle: Handle, event: PointerEvent<SVGRectElement>) => void, onRotateDown: (event: PointerEvent<SVGCircleElement>) => void, endpoint: CanvasElement | undefined, onEndpointDown: (endpoint: 'start' | 'end', event: PointerEvent<SVGCircleElement>) => void) {
  const handles: Array<[Handle, number, number]> = [['nw', bounds.x, bounds.y], ['n', bounds.x + bounds.width / 2, bounds.y], ['ne', bounds.x + bounds.width, bounds.y], ['e', bounds.x + bounds.width, bounds.y + bounds.height / 2], ['se', bounds.x + bounds.width, bounds.y + bounds.height], ['s', bounds.x + bounds.width / 2, bounds.y + bounds.height], ['sw', bounds.x, bounds.y + bounds.height], ['w', bounds.x, bounds.y + bounds.height / 2]]
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
  return <g className="selection-overlay"><rect className="selection-box" x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} /><line className="rotation-stem" x1={center.x} y1={bounds.y} x2={center.x} y2={bounds.y - 22} /><circle className="rotation-handle" cx={center.x} cy={bounds.y - 28} r="5" onPointerDown={onRotateDown} /><g>{handles.map(([handle, x, y]) => <rect key={handle} className="resize-handle" data-handle={handle} x={x - 5} y={y - 5} width="10" height="10" onPointerDown={(event) => onHandleDown(handle, event)} />)}</g>{endpoint && (endpoint.type === 'line' || endpoint.type === 'arrow') && <g><circle className="endpoint-handle" cx={endpoint.x} cy={endpoint.y} r="5" onPointerDown={(event) => onEndpointDown('start', event)} /><circle className="endpoint-handle" cx={endpoint.x2} cy={endpoint.y2} r="5" onPointerDown={(event) => onEndpointDown('end', event)} /></g>}</g>
}

export function CanvasEditor() {
  const activeTool = useEditorStore((state) => state.activeTool), elements = useEditorStore((state) => state.elements), selectedIds = useEditorStore((state) => state.selectedIds), zoom = useEditorStore((state) => state.zoom), pan = useEditorStore((state) => state.pan)
  const addElement = useEditorStore((state) => state.addElement), updateElement = useEditorStore((state) => state.updateElement), removeElement = useEditorStore((state) => state.removeElement), selectElements = useEditorStore((state) => state.selectElements), beginInteraction = useEditorStore((state) => state.beginInteraction), updateElements = useEditorStore((state) => state.updateElements), commitInteraction = useEditorStore((state) => state.commitInteraction)
  const deleteSelected = useEditorStore((state) => state.deleteSelected), undo = useEditorStore((state) => state.undo), redo = useEditorStore((state) => state.redo), copySelected = useEditorStore((state) => state.copySelected), pasteClipboard = useEditorStore((state) => state.pasteClipboard), duplicateSelected = useEditorStore((state) => state.duplicateSelected), selectAll = useEditorStore((state) => state.selectAll), groupSelected = useEditorStore((state) => state.groupSelected), ungroupSelected = useEditorStore((state) => state.ungroupSelected), setPan = useEditorStore((state) => state.setPan), zoomAt = useEditorStore((state) => state.zoomAt)
  const svgRef = useRef<SVGSVGElement>(null), roughLayerRef = useRef<SVGGElement>(null), interactionRef = useRef<Interaction | null>(null), spaceHeld = useRef(false)
  const [navigation, setNavigation] = useState<{ start: Point; origin: Point } | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [editingTextId, setEditingTextId] = useState<string | null>(null)
  const [editingTextValue, setEditingTextValue] = useState('')
  const pointFromEvent = (event: { clientX: number; clientY: number }): Point => { const bounds = svgRef.current!.getBoundingClientRect(); const scale = zoom / 100; return { x: (event.clientX - bounds.left - pan.x) / scale, y: (event.clientY - bounds.top - pan.y) / scale } }
  const selectedElements = elements.filter((element) => selectedIds.includes(element.id)), visibleSelectedElements = selectedElements.filter((element) => element.visible !== false), selectionBounds = unionBounds(visibleSelectedElements), endpointElement = selectedElements.length === 1 ? selectedElements[0] : undefined
  const editingText = editingTextId ? elements.find((element) => element.id === editingTextId) : undefined

  const startTextEditing = (element: CanvasElement) => { if (element.type !== 'text' || element.locked) return; setEditingTextId(element.id); setEditingTextValue(element.text) }
  const commitTextEditing = () => { if (!editingTextId) return; if (editingTextValue.trim()) updateElement(editingTextId, (element) => element.type === 'text' ? { ...element, text: editingTextValue } : element); else removeElement(editingTextId); setEditingTextId(null); setEditingTextValue('') }
  const cancelTextEditing = () => { setEditingTextId(null); setEditingTextValue('') }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      const modifier = event.ctrlKey || event.metaKey
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedIds.length) { event.preventDefault(); deleteSelected() }
      else if (modifier && event.key.toLowerCase() === 'z') { event.preventDefault(); event.shiftKey ? redo() : undo() }
      else if (modifier && event.key.toLowerCase() === 'c') { event.preventDefault(); copySelected() }
      else if (modifier && event.key.toLowerCase() === 'v') { event.preventDefault(); pasteClipboard() }
      else if (modifier && event.key.toLowerCase() === 'd') { event.preventDefault(); duplicateSelected() }
      else if (modifier && event.key.toLowerCase() === 'a') { event.preventDefault(); selectAll() }
      else if (modifier && event.key.toLowerCase() === 'g') { event.preventDefault(); event.shiftKey ? ungroupSelected() : groupSelected() }
      else if (event.code === 'Space') { spaceHeld.current = true; event.preventDefault() }
    }
    const handleKeyUp = (event: KeyboardEvent) => { if (event.code === 'Space') spaceHeld.current = false }
    window.addEventListener('keydown', handleKeyDown); window.addEventListener('keyup', handleKeyUp); return () => { window.removeEventListener('keydown', handleKeyDown); window.removeEventListener('keyup', handleKeyUp) }
  }, [copySelected, deleteSelected, duplicateSelected, groupSelected, pasteClipboard, redo, selectAll, selectedIds, undo, ungroupSelected])

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const point = pointFromEvent(event)
    if (spaceHeld.current || event.button === 1) { capturePointer(event.currentTarget, event.pointerId); setNavigation({ start: { x: event.clientX, y: event.clientY }, origin: pan }); return }
    if (activeTool === 'select') {
      const target = event.target as Element, id = target.closest('[data-element-id]')?.getAttribute('data-element-id')
      if (!id) { selectElements([]); return }
      const additive = event.shiftKey
      const targetElement = elements.find((element) => element.id === id), groupIds = targetElement?.groupId ? elements.filter((element) => element.groupId === targetElement.groupId).map((element) => element.id) : [id]
      const ids = additive ? [...selectedIds, ...groupIds] : groupIds
      selectElements(ids, false)
      const moving = elements.filter((element) => ids.includes(element.id))
      if (moving.some((element) => element.locked)) return
      beginInteraction(); interactionRef.current = { kind: 'move', start: point, originals: moving, initialElements: elements, bounds: unionBounds(moving)! }
      capturePointer(event.currentTarget, event.pointerId); return
    }
    if (activeTool === 'text') { const id = makeId(); addElement({ id, type: 'text', x: point.x, y: point.y, text: '', ...defaultStyle }); setEditingTextId(id); setEditingTextValue(''); return }
    capturePointer(event.currentTarget, event.pointerId); setDraft({ tool: activeTool, start: point, points: [point] })
  }

  const handleHandleDown = (handle: Handle, event: PointerEvent<SVGRectElement>) => {
    event.stopPropagation(); if (!selectionBounds) return
    beginInteraction(); interactionRef.current = { kind: 'resize', start: pointFromEvent(event), originals: selectedElements, initialElements: elements, handle, bounds: selectionBounds }; capturePointer(svgRef.current, event.pointerId)
  }

  const handleRotateDown = (event: PointerEvent<SVGCircleElement>) => { event.stopPropagation(); if (!selectionBounds) return; beginInteraction(); interactionRef.current = { kind: 'rotate', start: pointFromEvent(event), originals: selectedElements, initialElements: elements, bounds: selectionBounds }; capturePointer(svgRef.current, event.pointerId) }
  const handleEndpointDown = (endpoint: 'start' | 'end', event: PointerEvent<SVGCircleElement>) => { event.stopPropagation(); if (!endpointElement || (endpointElement.type !== 'line' && endpointElement.type !== 'arrow')) return; beginInteraction(); interactionRef.current = { kind: 'endpoint', endpoint, start: pointFromEvent(event), originals: [endpointElement], initialElements: elements, bounds: selectionBounds! }; capturePointer(svgRef.current, event.pointerId) }

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (navigation) { setPan({ x: navigation.origin.x + event.clientX - navigation.start.x, y: navigation.origin.y + event.clientY - navigation.start.y }); return }
    if (draft) { const point = pointFromEvent(event); setDraft({ ...draft, points: draft.tool === 'draw' ? [...draft.points, point] : [point] }); return }
    const interaction = interactionRef.current; if (!interaction) return
    const point = pointFromEvent(event), dx = point.x - interaction.start.x, dy = point.y - interaction.start.y
    if (interaction.kind === 'move') { const movedIds = interaction.originals.map((element) => element.id); updateElements((element) => { const original = interaction.initialElements.find((item) => item.id === element.id); return original && interaction.originals.some((item) => item.id === element.id) ? translate(original, dx, dy) : original?.type === 'arrow' ? translateWithBindings(original, dx, dy, movedIds) : element }) }
    else if (interaction.kind === 'rotate') { const center = { x: interaction.bounds.x + interaction.bounds.width / 2, y: interaction.bounds.y + interaction.bounds.height / 2 }, startAngle = Math.atan2(interaction.start.y - center.y, interaction.start.x - center.x), currentAngle = Math.atan2(point.y - center.y, point.x - center.x), delta = (currentAngle - startAngle) * 180 / Math.PI; updateElements((element) => { const original = interaction.initialElements.find((item) => item.id === element.id); return original && interaction.originals.some((item) => item.id === element.id) ? rotateElement(original, center, delta) : element }) }
    else if (interaction.kind === 'endpoint') updateElements((element) => { const original = interaction.initialElements.find((item) => item.id === element.id); return original && (original.type === 'line' || original.type === 'arrow') ? interaction.endpoint === 'start' ? { ...original, x: point.x, y: point.y, startBinding: undefined } : { ...original, x2: point.x, y2: point.y, endBinding: undefined } : element })
    else if (interaction.handle) {
      const old = interaction.bounds, handle = interaction.handle
      let left = old.x, right = old.x + old.width, top = old.y, bottom = old.y + old.height
      if (handle.includes('w')) left = Math.min(right - 8, old.x + dx); if (handle.includes('e')) right = Math.max(left + 8, old.x + old.width + dx)
      if (handle.includes('n')) top = Math.min(bottom - 8, old.y + dy); if (handle.includes('s')) bottom = Math.max(top + 8, old.y + old.height + dy)
      if (event.shiftKey && handle.length === 2) { const size = Math.max(right - left, bottom - top); if (handle.includes('w')) left = right - size; else right = left + size; if (handle.includes('n')) top = bottom - size; else bottom = top + size }
      const next = { x: left, y: top, width: right - left, height: bottom - top }
      updateElements((element) => { const original = interaction.initialElements.find((item) => item.id === element.id); return original && interaction.originals.some((item) => item.id === element.id) ? resizeElement(original, old, next) : element })
    }
  }

  const handlePointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (navigation) { setNavigation(null); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); return }
    if (draft) { const point = pointFromEvent(event), points = draft.tool === 'draw' ? [...draft.points, point] : [point], end = points.at(-1)!; const element = draft.tool === 'draw' ? { id: 'draft', type: 'draw' as const, points, ...defaultStyle } : (draft.tool === 'line' || draft.tool === 'arrow' ? { id: 'draft', type: draft.tool, x: draft.start.x, y: draft.start.y, x2: end.x, y2: end.y, ...defaultStyle } : { id: 'draft', type: draft.tool, ...normalize(draft.start, end), ...defaultStyle }); const committed = attachBindings(element, elements, draft.start, end); if (draft.tool === 'draw' || end.x !== draft.start.x || end.y !== draft.start.y) addElement({ ...committed, id: makeId() }); setDraft(null); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); return }
    if (interactionRef.current) { commitInteraction(); interactionRef.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId) }
  }

  const handleWheel = (event: WheelEvent<SVGSVGElement>) => { const bounds = svgRef.current!.getBoundingClientRect(); zoomAt(zoom * (event.deltaY > 0 ? .9 : 1.1), { x: event.clientX - bounds.left, y: event.clientY - bounds.top }) }
  const preview = draft ? (() => { const end = draft.points.at(-1)!; return draft.tool === 'draw' ? { id: 'draft', type: 'draw' as const, points: draft.points, ...defaultStyle } : draft.tool === 'line' || draft.tool === 'arrow' ? { id: 'draft', type: draft.tool, x: draft.start.x, y: draft.start.y, x2: end.x, y2: end.y, ...defaultStyle } : { id: 'draft', type: draft.tool, ...normalize(draft.start, end), ...defaultStyle } })() : null
  useEffect(() => { if (!roughLayerRef.current || !svgRef.current) return; roughLayerRef.current.replaceChildren(); const generator = rough.svg(svgRef.current); [...elements.filter((element) => element.visible !== false), ...(preview ? [preview] : [])].filter((element) => !['image', 'text'].includes(element.type)).forEach((element) => roughLayerRef.current?.append(drawRoughElement(generator, element))) }, [elements, preview])
  const hiddenLocked = visibleSelectedElements.some((element) => element.locked)
  const textScale = zoom / 100
  const textEditorStyle = editingText && editingText.type === 'text' ? { left: pan.x + editingText.x * textScale, top: pan.y + (editingText.y - (editingText.fontSize ?? 20)) * textScale, color: editingText.stroke, fontFamily: (editingText.fontFamily ?? 'DM Sans') + ', sans-serif', fontSize: (editingText.fontSize ?? 20) * textScale, textAlign: editingText.textAlign, minWidth: 160 * textScale } : undefined
  return <section className="canvas" aria-label="Whiteboard canvas"><svg ref={svgRef} className="drawing-surface" onDoubleClick={(event) => { const id = (event.target as Element).closest('[data-element-id]')?.getAttribute('data-element-id'); const element = id ? elements.find((item) => item.id === id) : undefined; if (element?.type === 'text') startTextEditing(element) }} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={() => { setDraft(null); interactionRef.current = null; setNavigation(null) }} onWheel={handleWheel}><defs><marker id="arrowhead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8" fill="none" stroke="#5b5ce2" strokeWidth="1.5" /></marker></defs><g transform={'translate(' + pan.x + ' ' + pan.y + ') scale(' + textScale + ')'}><g ref={roughLayerRef} className="rough-layer" />{elements.filter((element) => element.visible !== false).map(renderNativeElement)}{selectionBounds && !hiddenLocked && selectionOverlay(selectionBounds, handleHandleDown, handleRotateDown, endpointElement, handleEndpointDown)}</g></svg>{editingText && editingText.type === 'text' && <textarea className="text-editor" aria-label="Edit text" autoFocus value={editingTextValue} style={textEditorStyle} onPointerDown={(event) => event.stopPropagation()} onChange={(event) => setEditingTextValue(event.target.value)} onBlur={commitTextEditing} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); cancelTextEditing() } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); commitTextEditing() } }} />}{elements.length === 0 && !draft && !editingText && <div className="canvas-center-mark" aria-hidden="true"><span>Start drawing</span><small>Select a tool to begin</small></div>}</section>
}
