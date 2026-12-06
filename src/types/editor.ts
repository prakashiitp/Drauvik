export type ToolId = 'select' | 'rectangle' | 'diamond' | 'ellipse' | 'arrow' | 'line' | 'draw' | 'text'
export type ToolDefinition = { id: ToolId; label: string; shortcut: string }

export type Point = { x: number; y: number }
export type ElementStyle = { stroke: string; strokeWidth: number; fill: string; opacity: number }
export type LayerMeta = { groupId?: string; locked?: boolean; visible?: boolean; name?: string }

type ShapeBase = ElementStyle & LayerMeta & { id: string; x: number; y: number; width: number; height: number }
export type RectangleElement = ShapeBase & { type: 'rectangle' }
export type DiamondElement = ShapeBase & { type: 'diamond' }
export type EllipseElement = ShapeBase & { type: 'ellipse' }
export type LineElement = ElementStyle & LayerMeta & { id: string; type: 'line' | 'arrow'; x: number; y: number; x2: number; y2: number }
export type DrawElement = ElementStyle & LayerMeta & { id: string; type: 'draw'; points: Point[] }
export type TextElement = ElementStyle & LayerMeta & { id: string; type: 'text'; x: number; y: number; text: string; fontSize: number }
export type CanvasElement = RectangleElement | DiamondElement | EllipseElement | LineElement | DrawElement | TextElement
