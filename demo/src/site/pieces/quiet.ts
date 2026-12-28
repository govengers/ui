// A dialog that opens by itself in a frame takes the focus from the page around it, out of the field
// somebody is typing in. While it is quiet here, what opens leaves the focus where it is.
let quiet = false

const { showModal } = HTMLDialogElement.prototype
const { focus } = HTMLElement.prototype
const { select } = HTMLInputElement.prototype
HTMLDialogElement.prototype.showModal = function () {
  if (!quiet) { showModal.call(this); return }
  const { inert } = this
  // The browser looks for something to focus in it, and finds nothing.
  this.inert = true
  showModal.call(this)
  this.inert = inert
}
HTMLElement.prototype.focus = function (options) { if (!quiet) focus.call(this, options) }
// Marking the text of a field focuses it as well.
HTMLInputElement.prototype.select = function () { if (!quiet) select.call(this) }

export function hush(on: boolean): void { quiet = on }
