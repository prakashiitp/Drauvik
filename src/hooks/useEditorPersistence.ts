import { useEffect } from 'react'
import { useEditorStore } from '../store/editorStore'

const STORAGE_KEY = 'drauvik-workspace-v1'

export function useEditorPersistence() {
  useEffect(() => useEditorStore.subscribe((state) => {
    try {
      const boards = state.boards.map((board) => board.id === state.currentBoardId ? { ...board, elements: state.elements } : board)
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ boards, currentBoardId: state.currentBoardId }))
    } catch (error) {
      console.warn('Drauvik could not save this board locally.', error)
    }
  }), [])
}
