// A dialog that opens by itself in a frame takes the focus from the page around it, out of the field
// somebody is typing in. While it is quiet here, what opens leaves the focus where it is.
let quiet = false

const { showModal } = HTMLDialogElement.prototype
const { focus, showPopover } = HTMLElement.prototype
const { select } = HTMLInputElement.prototype
/** The browser looks for something to focus in what opens (`autofocus`), and finds nothing. */
function unseen(element: HTMLElement, open: () => void): void {
  if (!quiet) { open(); return }
  const { inert } = element
  element.inert = true
  open()
  element.inert = inert
}
HTMLDialogElement.prototype.showModal = function () { unseen(this, () => showModal.call(this)) }
HTMLElement.prototype.showPopover = function (...options) { unseen(this, () => showPopover.apply(this, options)) }
HTMLElement.prototype.focus = function (options) { if (!quiet) focus.call(this, options) }
// Marking the text of a field focuses it as well.
HTMLInputElement.prototype.select = function () { if (!quiet) select.call(this) }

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
