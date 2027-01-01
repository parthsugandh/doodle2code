export type Way = 'rise' | 'up' | 'pop' | 'side' | 'draw' | 'light' | 'flip' | 'drop'
export function rise(element: Element, delay?: number): boolean
export function arrive(element: HTMLElement, way: Way, delay?: number): void
export function watchArrivals(root?: ParentNode): () => void
