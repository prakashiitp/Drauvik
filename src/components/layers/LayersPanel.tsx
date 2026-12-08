import { ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, Eye, EyeOff, Layers3, Lock, Unlock, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useState } from 'react'
import { useEditorStore, type LayerOrder } from '../../store/editorStore'
import type { CanvasElement } from '../../types/editor'

const labels: Record<CanvasElement['type'], string> = { rectangle: 'Rectangle', ellipse: 'Ellipse', diamond: 'Diamond', line: 'Line', arrow: 'Arrow', draw: 'Freehand', text: 'Text', image: 'Image' }
const iconByType: Record<CanvasElement['type'], string> = { rectangle: '▭', ellipse: '○', diamond: '◇', line: '╱', arrow: '➜', draw: '✎', text: 'T', image: '▧' }

export function LayersPanel() {
  const [collapsed, setCollapsed] = useState(false)
  const elements = useEditorStore((state) => state.elements)
  const selectedIds = useEditorStore((state) => state.selectedIds)
  const selectElements = useEditorStore((state) => state.selectElements)
  const toggleLocked = useEditorStore((state) => state.toggleLocked)
  const toggleVisible = useEditorStore((state) => state.toggleVisible)
  const reorderSelected = useEditorStore((state) => state.reorderSelected)
  const applyOrder = (order: LayerOrder) => reorderSelected(order)
  if (collapsed) return <button className="layers-collapsed" aria-label="Open layers" onClick={() => setCollapsed(false)}><PanelLeftOpen size={16} /></button>
  return <aside className="layers-panel" aria-label="Layers panel">
    <div className="layers-header"><div><Layers3 size={15} /><span>Layers</span><em>{elements.length}</em></div><button aria-label="Collapse layers" onClick={() => setCollapsed(true)}><PanelLeftClose size={15} /></button></div>
    <div className="layer-order-actions"><button aria-label="Bring to front" onClick={() => applyOrder('front')}><ChevronsUp size={14} /></button><button aria-label="Bring forward" onClick={() => applyOrder('forward')}><ChevronUp size={14} /></button><button aria-label="Send backward" onClick={() => applyOrder('backward')}><ChevronDown size={14} /></button><button aria-label="Send to back" onClick={() => applyOrder('back')}><ChevronsDown size={14} /></button></div>
    <div className="layer-list">{[...elements].reverse().map((element) => { const selected = selectedIds.includes(element.id); return <div key={element.id} className={'layer-row ' + (selected ? 'is-selected ' : '') + (element.visible === false ? 'is-hidden' : '')} onClick={() => selectElements([element.id])}>
      <span className="layer-type-icon">{element.groupId ? '◈' : iconByType[element.type]}</span><span className="layer-name">{element.name ?? labels[element.type]}{element.groupId && <small>Group</small>}</span><button className="layer-action" aria-label={element.visible === false ? 'Show layer' : 'Hide layer'} onClick={(event) => { event.stopPropagation(); toggleVisible(element.id) }}>{element.visible === false ? <EyeOff size={13} /> : <Eye size={13} />}</button><button className="layer-action" aria-label={element.locked ? 'Unlock layer' : 'Lock layer'} onClick={(event) => { event.stopPropagation(); toggleLocked(element.id) }}>{element.locked ? <Lock size={13} /> : <Unlock size={13} />}</button>
    </div> })}</div>
  </aside>
}
