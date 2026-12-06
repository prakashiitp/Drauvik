import { Maximize, Minus, Plus } from 'lucide-react'
import { useEditorStore } from '../../store/editorStore'
import { IconButton } from './IconButton'
export function ZoomControls() {
  const zoom = useEditorStore((state) => state.zoom)
  const setZoom = useEditorStore((state) => state.setZoom)
  const fitToScreen = useEditorStore((state) => state.fitToScreen)
  return <div className="zoom-controls" aria-label="Zoom controls"><IconButton label="Zoom out" onClick={() => setZoom(zoom - 10)}><Minus size={16} /></IconButton><button className="zoom-value" type="button" onClick={() => setZoom(100)}>{zoom}%</button><IconButton label="Zoom in" onClick={() => setZoom(zoom + 10)}><Plus size={16} /></IconButton><span className="zoom-divider" /><IconButton label="Fit to screen" onClick={fitToScreen}><Maximize size={15} /></IconButton></div>
}
