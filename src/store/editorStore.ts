import { create } from 'zustand'
import type { CanvasElement, Point, ToolId } from '../types/editor'

type Snapshot = { elements: CanvasElement[]; selectedIds: string[] }
export type Board = { id: string; name: string; elements: CanvasElement[] }
const STORAGE_KEY = 'drauvik-workspace-v1'
const defaultBoard: Board = { id: 'board-default', name: 'Untitled board', elements: [] }
function loadWorkspace(): { boards: Board[]; currentBoardId: string; elements: CanvasElement[] } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { boards?: Board[]; currentBoardId?: string } | null
    const boards = saved?.boards?.length ? saved.boards : [defaultBoard]
    const currentBoardId = boards.some((board) => board.id === saved?.currentBoardId) ? saved!.currentBoardId! : boards[0].id
    return { boards, currentBoardId, elements: boards.find((board) => board.id === currentBoardId)?.elements ?? [] }
  } catch { return { boards: [defaultBoard], currentBoardId: defaultBoard.id, elements: [] } }
}
const initialWorkspace = typeof window === 'undefined' ? { boards: [defaultBoard], currentBoardId: defaultBoard.id, elements: [] as CanvasElement[] } : loadWorkspace()
export type LayerOrder = 'forward' | 'backward' | 'front' | 'back'
type EditorState = {
  activeTool: ToolId
  zoom: number
  pan: Point
  elements: CanvasElement[]
  boards: Board[]
  currentBoardId: string
  selectedIds: string[]
  clipboard: CanvasElement[]
  past: Snapshot[]
  future: Snapshot[]
  interactionStart: Snapshot | null
  setActiveTool: (tool: ToolId) => void
  setZoom: (zoom: number) => void
  setPan: (pan: Point) => void
  zoomAt: (zoom: number, point: Point) => void
  fitToScreen: () => void
  selectElements: (ids: string[], additive?: boolean) => void
  selectAll: () => void
  createBoard: (name?: string) => void
  switchBoard: (id: string) => void
  renameBoard: (name: string) => void
  addElement: (element: CanvasElement) => void
  updateElement: (id: string, updater: (element: CanvasElement) => CanvasElement) => void
  removeElement: (id: string) => void
  beginInteraction: () => void
  updateElements: (updater: (element: CanvasElement) => CanvasElement) => void
  commitInteraction: () => void
  deleteSelected: () => void
  updateSelectedStyle: (patch: Partial<Pick<CanvasElement, 'stroke' | 'strokeWidth' | 'fill' | 'opacity' | 'strokeStyle' | 'roughness' | 'fontFamily' | 'fontSize' | 'textAlign'>>) => void
  copySelected: () => void
  pasteClipboard: () => void
  duplicateSelected: () => void
  groupSelected: () => void
  ungroupSelected: () => void
  reorderSelected: (order: LayerOrder) => void
  toggleLocked: (id: string) => void
  toggleVisible: (id: string) => void
  undo: () => void
  redo: () => void
}

const snapshot = (state: EditorState): Snapshot => ({ elements: state.elements, selectedIds: state.selectedIds })
const withHistory = (state: EditorState, previous: Snapshot) => ({ past: [...state.past, previous], future: [] as Snapshot[] })
const cloneWithOffset = (element: CanvasElement, offset: number): CanvasElement => {
  const id = 'element-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8)
  if (element.type === 'draw') return { ...element, id, points: element.points.map((point) => ({ x: point.x + offset, y: point.y + offset })) }
  if (element.type === 'line' || element.type === 'arrow') return { ...element, id, x: element.x + offset, y: element.y + offset, x2: element.x2 + offset, y2: element.y2 + offset }
  return { ...element, id, x: element.x + offset, y: element.y + offset }
}

export const useEditorStore = create<EditorState>((set) => ({
  activeTool: 'select', zoom: 100, pan: { x: 0, y: 0 }, elements: initialWorkspace.elements, boards: initialWorkspace.boards, currentBoardId: initialWorkspace.currentBoardId, selectedIds: [], clipboard: [], past: [], future: [], interactionStart: null,
  setActiveTool: (activeTool) => set({ activeTool }),
  setZoom: (zoom) => set({ zoom: Math.round(Math.min(300, Math.max(25, zoom)) * 100) / 100 }),
  setPan: (pan) => set({ pan }),
  zoomAt: (zoom, point) => set((state) => { const nextZoom = Math.round(Math.min(300, Math.max(25, zoom)) * 100) / 100; const scale = nextZoom / state.zoom; return { zoom: nextZoom, pan: { x: point.x - (point.x - state.pan.x) * scale, y: point.y - (point.y - state.pan.y) * scale } } }),
  fitToScreen: () => set({ zoom: 100, pan: { x: 0, y: 0 } }),
  /*
  fitToScreen: () => set((state) => { const visible = state.elements.filter((element) => element.visible !== false); if (!visible.length) return { zoom: 100, pan: { x: 0, y: 0 } }; const bounds = visible.map((element) => { if (element.type === 'draw') { const xs = element.points.map((point) => point.x), ys = element.points.map((point) => point.y); return { x: Math.min(...xs), y: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) } } if (element.type === 'line' || element.type === 'arrow') return { x: Math.min(element.x, element.x2), y: Math.min(element.y, element.y2), right: Math.max(element.x, element.x2), bottom: Math.max(element.y, element.y2) }; if (element.type === 'text') return { x: element.x, y: element.y - element.fontSize, right: element.x + element.text.length * element.fontSize * .6, bottom: element.y }; return { x: element.x, y: element.y, right: element.x + element.width, bottom: element.y + element.height } }); const left = Math.min(...bounds.map((bound) => bound.x)), top = Math.min(...bounds.map((bound) => bound.y)), right = Math.max(...bounds.map((bound) => bound.right)), bottom = Math.max(...bounds.map((bound) => bound.bottom)); const width = Math.max(1, right - left), height = Math.max(1, bottom - top), nextZoom = Math.round(Math.min(200, Math.max(25, Math.min((window.innerWidth * .72) / width, (window.innerHeight * .72) / height) * 100) * 100) / 100, scale = nextZoom / 100; return { zoom: nextZoom, pan: { x: (window.innerWidth - width * scale) / 2 - left * scale, y: (window.innerHeight - height * scale) / 2 - top * scale } } }),
  */
  selectElements: (ids, additive = false) => set((state) => { const expanded = ids.flatMap((id) => { const element = state.elements.find((item) => item.id === id); return element?.groupId ? state.elements.filter((item) => item.groupId === element.groupId).map((item) => item.id) : [id] }); return { selectedIds: additive ? Array.from(new Set([...state.selectedIds, ...expanded])) : Array.from(new Set(expanded)) } }),
  selectAll: () => set((state) => ({ selectedIds: state.elements.filter((element) => element.visible !== false).map((element) => element.id) })),
  createBoard: (name = 'Untitled board') => set((state) => { const board = { id: 'board-' + Date.now(), name, elements: [] }; const boards = state.boards.map((item) => item.id === state.currentBoardId ? { ...item, elements: state.elements } : item); return { boards: [...boards, board], currentBoardId: board.id, elements: [], selectedIds: [], past: [], future: [], interactionStart: null, pan: { x: 0, y: 0 }, zoom: 100 } }),
  switchBoard: (id) => set((state) => { const target = state.boards.find((board) => board.id === id); if (!target || target.id === state.currentBoardId) return {}; const boards = state.boards.map((item) => item.id === state.currentBoardId ? { ...item, elements: state.elements } : item); return { boards, currentBoardId: target.id, elements: target.elements, selectedIds: [], past: [], future: [], interactionStart: null, pan: { x: 0, y: 0 }, zoom: 100 } }),
  renameBoard: (name) => set((state) => { const cleanName = name.trim() || 'Untitled board'; return { boards: state.boards.map((board) => board.id === state.currentBoardId ? { ...board, name: cleanName } : board) } }),
  addElement: (element) => set((state) => ({ elements: [...state.elements, element], selectedIds: [element.id], ...withHistory(state, snapshot(state)) })),
  updateElement: (id, updater) => set((state) => ({ elements: state.elements.map((element) => element.id === id ? updater(element) : element), ...withHistory(state, snapshot(state)) })),
  removeElement: (id) => set((state) => ({ elements: state.elements.filter((element) => element.id !== id), selectedIds: state.selectedIds.filter((selectedId) => selectedId !== id), ...withHistory(state, snapshot(state)) })),
  beginInteraction: () => set((state) => ({ interactionStart: snapshot(state) })),
  updateElements: (updater) => set((state) => ({ elements: state.elements.map(updater) })),
  commitInteraction: () => set((state) => state.interactionStart ? { ...withHistory(state, state.interactionStart), interactionStart: null } : {}),
  deleteSelected: () => set((state) => state.selectedIds.length ? { elements: state.elements.filter((element) => !state.selectedIds.includes(element.id)), selectedIds: [], ...withHistory(state, snapshot(state)) } : {}),
  updateSelectedStyle: (patch) => set((state) => state.selectedIds.length ? { elements: state.elements.map((element) => state.selectedIds.includes(element.id) ? { ...element, ...patch } : element), ...withHistory(state, snapshot(state)) } : {}),
  copySelected: () => set((state) => ({ clipboard: state.elements.filter((element) => state.selectedIds.includes(element.id)) })),
  pasteClipboard: () => set((state) => { const pasted = state.clipboard.map((element) => cloneWithOffset(element, 16)); return pasted.length ? { elements: [...state.elements, ...pasted], selectedIds: pasted.map((element) => element.id), ...withHistory(state, snapshot(state)) } : {} }),
  duplicateSelected: () => set((state) => { const duplicated = state.elements.filter((element) => state.selectedIds.includes(element.id)).map((element) => cloneWithOffset(element, 16)); return duplicated.length ? { elements: [...state.elements, ...duplicated], selectedIds: duplicated.map((element) => element.id), ...withHistory(state, snapshot(state)) } : {} }),
  groupSelected: () => set((state) => { if (state.selectedIds.length < 2) return {}; const groupId = 'group-' + Date.now(); return { elements: state.elements.map((element) => state.selectedIds.includes(element.id) ? { ...element, groupId } : element), ...withHistory(state, snapshot(state)) } }),
  ungroupSelected: () => set((state) => { const groupIds = new Set(state.elements.filter((element) => state.selectedIds.includes(element.id)).map((element) => element.groupId).filter(Boolean)); if (!groupIds.size) return {}; return { elements: state.elements.map((element) => element.groupId && groupIds.has(element.groupId) ? { ...element, groupId: undefined } : element), ...withHistory(state, snapshot(state)) } }),
  reorderSelected: (order) => set((state) => { const selected = state.elements.filter((element) => state.selectedIds.includes(element.id)); if (!selected.length) return {}; const rest = state.elements.filter((element) => !state.selectedIds.includes(element.id)); if (order === 'front') return { elements: [...rest, ...selected], ...withHistory(state, snapshot(state)) }; if (order === 'back') return { elements: [...selected, ...rest], ...withHistory(state, snapshot(state)) }; const current = [...state.elements]; const step = order === 'forward' ? 1 : -1; const indices = state.elements.map((element, index) => state.selectedIds.includes(element.id) ? index : -1).filter((index) => index >= 0); const from = order === 'forward' ? Math.max(...indices) : Math.min(...indices); const to = from + step; if (to < 0 || to >= current.length || state.selectedIds.includes(current[to].id)) return {}; [current[from], current[to]] = [current[to], current[from]]; return { elements: current, ...withHistory(state, snapshot(state)) } }),
  toggleLocked: (id) => set((state) => { const element = state.elements.find((item) => item.id === id); if (!element) return {}; const ids = element.groupId ? state.elements.filter((item) => item.groupId === element.groupId).map((item) => item.id) : [id]; return { elements: state.elements.map((item) => ids.includes(item.id) ? { ...item, locked: !element.locked } : item), ...withHistory(state, snapshot(state)) } }),
  toggleVisible: (id) => set((state) => { const element = state.elements.find((item) => item.id === id); if (!element) return {}; return { elements: state.elements.map((item) => item.id === id ? { ...item, visible: item.visible === false } : item), ...withHistory(state, snapshot(state)) } }),
  undo: () => set((state) => { const previous = state.past.at(-1); return previous ? { elements: previous.elements, selectedIds: previous.selectedIds, past: state.past.slice(0, -1), future: [snapshot(state), ...state.future] } : {} }),
  redo: () => set((state) => { const next = state.future[0]; return next ? { elements: next.elements, selectedIds: next.selectedIds, past: [...state.past, snapshot(state)], future: state.future.slice(1) } : {} }),
}))
