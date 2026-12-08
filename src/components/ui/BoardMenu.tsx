import { ChevronDown, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useEditorStore } from '../../store/editorStore'

export function BoardMenu() {
  const [open, setOpen] = useState(false)
  const boards = useEditorStore((state) => state.boards)
  const currentBoardId = useEditorStore((state) => state.currentBoardId)
  const createBoard = useEditorStore((state) => state.createBoard)
  const switchBoard = useEditorStore((state) => state.switchBoard)
  const renameBoard = useEditorStore((state) => state.renameBoard)
  const current = boards.find((board) => board.id === currentBoardId)
  const rename = () => { const name = window.prompt('Rename board', current?.name ?? 'Untitled board'); if (name !== null) renameBoard(name) }
  return <div className="board-menu-wrap"><button className="document-title board-menu-trigger" type="button" onClick={() => setOpen((value) => !value)}><span className="document-dot" /><span>{current?.name ?? 'Untitled board'}</span><ChevronDown size={13} /></button>{open && <div className="board-menu" role="menu"><div className="board-menu-heading">Your boards</div>{boards.map((board) => <button key={board.id} className={'board-option ' + (board.id === currentBoardId ? 'is-current' : '')} role="menuitem" onClick={() => { switchBoard(board.id); setOpen(false) }}>{board.name}<small>{board.elements.length} elements</small></button>)}<div className="board-menu-actions"><button type="button" onClick={rename}><Pencil size={13} />Rename</button><button type="button" onClick={() => { createBoard(); setOpen(false) }}><Plus size={13} />New board</button></div></div>}</div>
}
