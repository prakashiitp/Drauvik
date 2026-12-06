import { ArrowUpRight, Circle, Diamond, Minus, MousePointer2, Pencil, Square, Type } from 'lucide-react'
import { useEditorStore } from '../../store/editorStore'
import type { ToolDefinition } from '../../types/editor'
import { IconButton } from '../ui/IconButton'
const tools: ToolDefinition[] = [{ id: 'select', label: 'Select', shortcut: '1' }, { id: 'rectangle', label: 'Rectangle', shortcut: '2' }, { id: 'diamond', label: 'Diamond', shortcut: '3' }, { id: 'ellipse', label: 'Ellipse', shortcut: '4' }, { id: 'arrow', label: 'Arrow', shortcut: '5' }, { id: 'line', label: 'Line', shortcut: '6' }, { id: 'draw', label: 'Draw', shortcut: '7' }, { id: 'text', label: 'Text', shortcut: '8' }]
const icons = { select: MousePointer2, rectangle: Square, diamond: Diamond, ellipse: Circle, arrow: ArrowUpRight, line: Minus, draw: Pencil, text: Type }
export function Toolbar() {
  const activeTool = useEditorStore((state) => state.activeTool)
  const setActiveTool = useEditorStore((state) => state.setActiveTool)
  return <nav className="toolbar" aria-label="Drawing tools">{tools.map((tool) => { const Icon = icons[tool.id]; return <IconButton key={tool.id} label={`${tool.label} (${tool.shortcut})`} active={activeTool === tool.id} onClick={() => setActiveTool(tool.id)}><Icon size={18} strokeWidth={1.8} /></IconButton> })}</nav>
}
