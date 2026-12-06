import { CanvasEditor as Canvas } from './components/canvas/CanvasEditor'
import { ZoomControls } from './components/ui/ZoomControls'
import { StylePanel } from './components/ui/StylePanel'
import { Toolbar } from './components/toolbar/Toolbar'
import { LayersPanel } from './components/layers/LayersPanel'
import './App.css'

function App() {
  return (
    <main className="editor-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Drauvik home"><span className="brand-mark" aria-hidden="true"><span /><span /><span /></span><span className="brand-name">drauvik</span></a>
        <div className="document-title" aria-label="Current document"><span className="document-dot" /><span>Untitled board</span></div>
        <div className="topbar-actions"><button className="save-status" type="button"><span className="status-dot" />Saved</button><button className="share-button" type="button">Share</button><button className="avatar" type="button" aria-label="Open profile">PK</button></div>
      </header>
      <Toolbar />
      <LayersPanel />
      <Canvas />
      <StylePanel />
      <ZoomControls />
      <div className="canvas-hint" aria-hidden="true"><span>Space</span> to pan · <span>⌘ Z</span> to undo</div>
    </main>
  )
}

export default App
