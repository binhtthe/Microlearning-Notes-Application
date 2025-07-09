declare module '@antv/hierarchy' {
  export interface HierarchyAtomData {
    atomId: string
    title: string
    content: string
    parentAtomId: string | null
  }

  export interface LayoutNode {
    id: string
    data: HierarchyAtomData
    x: number
    y: number
    children?: LayoutNode[]
  }

  export interface LayoutEdge {
    source: LayoutNode
    target: LayoutNode
  }

  export function radialLayout(
    data: LayoutNode,
    options?: {
      center?: [number, number]
      linkDistance?: number
      nodeSize?: number
    }
  ): {
    nodes: LayoutNode[]
    edges: LayoutEdge[]
  }
}
