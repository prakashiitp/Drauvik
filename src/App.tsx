import { CanvasEditor as Canvas } from './components/canvas/CanvasEditor'
import { ZoomControls } from './components/ui/ZoomControls'
import { StylePanel } from './components/ui/StylePanel'
import { Toolbar } from './components/toolbar/Toolbar'
import { LayersPanel } from './components/layers/LayersPanel'
import { useEditorPersistence } from './hooks/useEditorPersistence'
import { BoardMenu } from './components/ui/BoardMenu'
import { ExportControls } from './components/ui/ExportControls'
import './App.css'

function App() {
  useEditorPersistence()
  return (
    <main className="editor-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Drauvik home"><span className="brand-mark" aria-hidden="true"><span /><span /><span /></span><span className="brand-name">drauvik</span></a>
        <BoardMenu />
        <div className="topbar-actions"><button className="save-status" type="button"><span className="status-dot" />Saved locally</button><ExportControls /><button className="share-button" type="button">Share</button><button className="avatar" type="button" aria-label="Open profile">PK</button></div>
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
