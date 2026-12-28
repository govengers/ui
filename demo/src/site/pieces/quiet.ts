// What opens by itself, in a frame or in an example of the page, takes the focus out of the field
// somebody is typing in and brings itself into view. Until somebody is at work there it does neither.
let quiet = false
/** A picture, and an example in the page itself that nobody has touched yet: they move and take nothing. */
const still = (element: Element): boolean => element.closest('[inert], [data-untouched]') !== null

const { showModal } = HTMLDialogElement.prototype
const { focus, showPopover } = HTMLElement.prototype
const { select } = HTMLInputElement.prototype
/** The browser looks for something to focus in what opens (`autofocus`), and finds nothing. */
function unseen(element: HTMLElement, open: () => void): void {
  if (!quiet && !still(element)) { open(); return }
  const { inert } = element
  element.inert = true
  open()
  element.inert = inert
}
HTMLDialogElement.prototype.showModal = function () { unseen(this, () => showModal.call(this)) }
HTMLElement.prototype.showPopover = function (...options) { unseen(this, () => showPopover.apply(this, options)) }
HTMLElement.prototype.focus = function (options) { if (!quiet && !still(this)) focus.call(this, options) }
// Marking the text of a field focuses it as well.
HTMLInputElement.prototype.select = function () { if (!quiet && !still(this)) select.call(this) }

/** What brings itself into view moves its own list, and the page only where somebody is at work. */
const { scrollIntoView } = Element.prototype
Element.prototype.scrollIntoView = function (options) {
  const { scrollX: left, scrollY: top } = window
  scrollIntoView.call(this, options)
  if (still(this) && (window.scrollY !== top || window.scrollX !== left || (typeof options === 'object' && options.behavior === 'smooth'))) window.scrollTo({ left, top, behavior: 'instant' })
}

/** A document in a frame scrolls itself, never the page it stands in: a tour looks for its target here only. */
export function stay(): void {
  const page = window.parent
  if (page === window) return
  const { scrollIntoView } = Element.prototype
  Element.prototype.scrollIntoView = function (options) {
    const { scrollX: left, scrollY: top } = page
    scrollIntoView.call(this, options)
    if (page.scrollY !== top || page.scrollX !== left || (typeof options === 'object' && options.behavior === 'smooth')) page.scrollTo({ left, top, behavior: 'instant' })
  }
}

export function hush(on: boolean): void { quiet = on }
