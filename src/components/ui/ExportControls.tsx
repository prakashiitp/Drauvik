import { Download, ImagePlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useEditorStore } from '../../store/editorStore'

function getSvgMarkup() {
  const svg = document.querySelector('.drawing-surface')?.cloneNode(true) as SVGSVGElement | null
  if (!svg) throw new Error('Canvas is not ready yet.')
  svg.querySelectorAll('.selection-overlay').forEach((node) => node.remove())
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  svg.setAttribute('width', String(window.innerWidth))
  svg.setAttribute('height', String(window.innerHeight))
  return new XMLSerializer().serializeToString(svg)
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob), link = document.createElement('a')
  link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url)
}

export function ExportControls() {
  const [open, setOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const addElement = useEditorStore((state) => state.addElement)
  const importImage = (file: File) => { if (!file.type.startsWith('image/')) return; const reader = new FileReader(); reader.onload = () => { const src = String(reader.result); const image = new Image(); image.onload = () => { const scale = Math.min(1, 360 / image.width, 260 / image.height); addElement({ id: 'element-' + Date.now(), type: 'image', x: 180, y: 160, width: image.width * scale, height: image.height * scale, src, alt: file.name, stroke: 'transparent', strokeWidth: 0, fill: 'transparent', opacity: 1, visible: true, locked: false }) }; image.src = src }; reader.readAsDataURL(file) }
  const exportSvg = () => { try { downloadBlob(new Blob([getSvgMarkup()], { type: 'image/svg+xml' }), 'drauvik-board.svg') } catch (error) { console.warn('SVG export failed', error) } }
  const exportPng = () => { try { const image = new Image(); image.onload = () => { const canvas = document.createElement('canvas'); canvas.width = window.innerWidth * 2; canvas.height = window.innerHeight * 2; const context = canvas.getContext('2d'); if (!context) return; context.scale(2, 2); context.fillStyle = '#fff'; context.fillRect(0, 0, window.innerWidth, window.innerHeight); context.drawImage(image, 0, 0); canvas.toBlob((blob) => blob && downloadBlob(blob, 'drauvik-board.png'), 'image/png') }; image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(getSvgMarkup()) } catch (error) { console.warn('PNG export failed', error) } }
  return <div className="export-controls"><button className="export-trigger" type="button" onClick={() => setOpen((value) => !value)}><Download size={14} />Export</button>{open && <div className="export-menu"><button onClick={exportPng}><Download size={13} />Export PNG</button><button onClick={exportSvg}><Download size={13} />Export SVG</button><button onClick={() => fileInput.current?.click()}><ImagePlus size={13} />Import image</button></div>}<input ref={fileInput} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) importImage(file); event.target.value = '' }} /></div>
}
