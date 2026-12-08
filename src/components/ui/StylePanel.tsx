import { useEditorStore } from '../../store/editorStore'

const colors = ['#20212a', '#5b5ce2', '#e07a5f', '#4f9d69', '#d9a441']
const fills = ['transparent', 'rgba(91, 92, 226, 0.08)', 'rgba(224, 122, 95, 0.14)', 'rgba(79, 157, 105, 0.14)', 'rgba(217, 164, 65, 0.16)']

export function StylePanel() {
  const selectedIds = useEditorStore((state) => state.selectedIds)
  const elements = useEditorStore((state) => state.elements)
  const updateSelectedStyle = useEditorStore((state) => state.updateSelectedStyle)
  if (!selectedIds.length) return null
  const selected = elements.find((element) => selectedIds.includes(element.id))
  if (!selected) return null
  return <aside className="style-panel" aria-label="Element properties">
    <div className="style-row"><span>Stroke</span><div className="swatches">{colors.map((color) => <button key={color} className="color-swatch" style={{ backgroundColor: color }} aria-label={'Set stroke ' + color} onClick={() => updateSelectedStyle({ stroke: color })} />)}</div></div>
    <div className="style-row"><span>Fill</span><div className="swatches">{fills.map((color) => <button key={color} className={'color-swatch fill-swatch ' + (color === 'transparent' ? 'is-transparent' : '')} style={{ backgroundColor: color }} aria-label={'Set fill ' + color} onClick={() => updateSelectedStyle({ fill: color })} />)}</div></div>
    <div className="style-row"><span>Width</span><div className="style-options">{[1, 2, 4].map((width) => <button key={width} className={selected.strokeWidth === width ? 'is-selected' : ''} onClick={() => updateSelectedStyle({ strokeWidth: width })}>{width}px</button>)}</div></div>
    <div className="style-row"><span>Opacity</span><div className="style-options">{[0.4, 0.7, 1].map((opacity) => <button key={opacity} className={selected.opacity === opacity ? 'is-selected' : ''} onClick={() => updateSelectedStyle({ opacity })}>{opacity * 100}%</button>)}</div></div>
    <div className="style-row"><span>Stroke</span><div className="style-options">{(['solid', 'dashed', 'dotted'] as const).map((strokeStyle) => <button key={strokeStyle} className={selected.strokeStyle === strokeStyle || (!selected.strokeStyle && strokeStyle === 'solid') ? 'is-selected' : ''} onClick={() => updateSelectedStyle({ strokeStyle })}>{strokeStyle}</button>)}</div></div>
    <div className="style-row"><span>Roughness</span><div className="style-options">{[0, 1, 2].map((roughness) => <button key={roughness} className={(selected.roughness ?? 0) === roughness ? 'is-selected' : ''} onClick={() => updateSelectedStyle({ roughness })}>{roughness === 0 ? 'Clean' : roughness === 1 ? 'Soft' : 'Sketch'}</button>)}</div></div>
    {selected.type === 'text' && <><div className="style-row"><span>Font</span><div className="style-options">{['DM Sans', 'Space Grotesk', 'Georgia'].map((fontFamily) => <button key={fontFamily} className={selected.fontFamily === fontFamily ? 'is-selected' : ''} onClick={() => updateSelectedStyle({ fontFamily })}>{fontFamily.split(' ')[0]}</button>)}</div></div><div className="style-row"><span>Size</span><div className="style-options">{[16, 20, 28, 36].map((fontSize) => <button key={fontSize} className={selected.fontSize === fontSize ? 'is-selected' : ''} onClick={() => updateSelectedStyle({ fontSize })}>{fontSize}</button>)}</div></div><div className="style-row"><span>Align</span><div className="style-options">{(['left', 'center', 'right'] as const).map((textAlign) => <button key={textAlign} className={selected.textAlign === textAlign || (!selected.textAlign && textAlign === 'left') ? 'is-selected' : ''} onClick={() => updateSelectedStyle({ textAlign })}>{textAlign[0].toUpperCase()}</button>)}</div></div></>}
  </aside>
}
