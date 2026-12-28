import type { VNode } from 'vue'

/**
 * The elements a piece draws somewhere inside an example, by the name of its component. The example may
 * put it at the foot of a card: a picture that shows only the head of the card would miss it.
 */
export function drawnBy(name: string, from: VNode | null | undefined, found: Element[] = []): Element[] {
  if (!from) return found
  const { component, children, suspense, el } = from
  if (component && (component.type as { __name?: string }).__name === name && el instanceof Element) found.push(el)
  drawnBy(name, component?.subTree, found)
  drawnBy(name, suspense?.activeBranch, found)
  if (Array.isArray(children)) for (const child of children) if (child && typeof child === 'object' && 'type' in child) drawnBy(name, child as VNode, found)
  return found
}
