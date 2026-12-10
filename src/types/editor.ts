export type ToolId = 'select' | 'rectangle' | 'diamond' | 'ellipse' | 'arrow' | 'line' | 'draw' | 'text'
export type ToolDefinition = { id: ToolId; label: string; shortcut: string }

export type Point = { x: number; y: number }
export type StrokeStyle = 'solid' | 'dashed' | 'dotted'
export type TextAlign = 'left' | 'center' | 'right'
export type ElementBinding = { elementId: string; anchor: Point }
export type ElementStyle = { stroke: string; strokeWidth: number; fill: string; opacity: number; strokeStyle?: StrokeStyle; roughness?: number; fontFamily?: string; fontSize?: number; textAlign?: TextAlign }
export type LayerMeta = { groupId?: string; locked?: boolean; visible?: boolean; name?: string; rotation?: number }

type ShapeBase = ElementStyle & LayerMeta & { id: string; x: number; y: number; width: number; height: number }
export type RectangleElement = ShapeBase & { type: 'rectangle' }
export type DiamondElement = ShapeBase & { type: 'diamond' }
export type EllipseElement = ShapeBase & { type: 'ellipse' }
export type LineElement = ElementStyle & LayerMeta & { id: string; type: 'line' | 'arrow'; x: number; y: number; x2: number; y2: number; startBinding?: ElementBinding | string; endBinding?: ElementBinding | string }
export type DrawElement = ElementStyle & LayerMeta & { id: string; type: 'draw'; points: Point[] }
export type TextElement = ElementStyle & LayerMeta & { id: string; type: 'text'; x: number; y: number; text: string; fontSize: number }
export type ImageElement = ElementStyle & LayerMeta & { id: string; type: 'image'; x: number; y: number; width: number; height: number; src: string; alt: string }
export type CanvasElement = RectangleElement | DiamondElement | EllipseElement | LineElement | DrawElement | TextElement | ImageElement
