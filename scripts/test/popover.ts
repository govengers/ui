// The popover attribute for tests: jsdom does not know it. `usePopovers()` in a test file gives its
// tests what the browser does with it: open and closed, one automatic popover at a time unless one
// stands in the other, the focus given back, and the toggle event a moment later.
import { afterAll, beforeAll } from 'bun:test'

const state = new WeakMap<Element, { from: Element | null }>()
const opened = new Set<HTMLElement>()

export const isShown = (element: Element): boolean => state.has(element)

function tell(element: HTMLElement, newState: 'open' | 'closed'): void {
  queueMicrotask(() => element.dispatchEvent(Object.assign(new Event('toggle'), { newState, oldState: newState === 'open' ? 'closed' : 'open' })))
}

function show(this: HTMLElement): void {
  if (state.has(this)) return
  if (this.getAttribute('popover') !== 'manual') for (const other of [...opened]) if (other.getAttribute('popover') !== 'manual' && !other.contains(this)) other.hidePopover()
  state.set(this, { from: document.activeElement })
  opened.add(this)
  // The harness compiles no styles: jsdom hides what is not a dialog by its own sheet only.
  this.style.display = 'block'
  tell(this, 'open')
}

function hide(this: HTMLElement): void {
  const own = state.get(this)
  if (!own) return
  for (const inner of [...opened]) if (inner !== this && this.contains(inner)) inner.hidePopover()
  const inside = this.contains(document.activeElement)
  state.delete(this)
  opened.delete(this)
  if (inside && own.from instanceof HTMLElement) own.from.focus()
  this.style.display = 'none'
  tell(this, 'closed')
}

export function usePopovers(): void {
  const proto = HTMLElement.prototype
  const own = { show: proto.showPopover, hide: proto.hidePopover, matches: Element.prototype.matches }
  beforeAll(() => {
    proto.showPopover = show
    proto.hidePopover = hide
    Element.prototype.matches = function (this: Element, selector: string): boolean {
      return selector === ':popover-open' ? state.has(this) : own.matches.call(this, selector)
    }
  })
  afterAll(() => {
    proto.showPopover = own.show
    proto.hidePopover = own.hide
    Element.prototype.matches = own.matches
  })
}
