// When a person takes over from the agent (D25): the first press or key that means the page. What only
// goes along with watching does not count: a modifier held for a moment, the volume, a copy, a picture
// of the screen, a finger that scrolls.

const quiet = /^(Meta|Control|Alt|AltGraph|Shift|CapsLock|NumLock|ScrollLock|Fn|FnLock|PrintScreen|Unidentified|Audio\w*|Media\w*|Brightness\w*|Volume\w*)$/

/** A key that is not meant for the page. */
export function idle(event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey'>): boolean {
  if (quiet.test(event.key)) return true
  // Cmd or Win with Shift is a picture of the screen, Cmd or Ctrl with C a copy.
  return (event.metaKey && event.shiftKey) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c')
}

/** Listens for the person while a plan runs. `spared` are the agent's own controls and the button it waits on; the agent's own clicks are not `trusted`. */
export function takesOver(taken: () => void, spared: (node: Element) => boolean, trusted = (event: Event): boolean => event.isTrusted) {
  let touch: number | undefined

  function meant(event: Event): boolean {
    const node = event.target instanceof Element ? event.target : null
    return trusted(event) && !(node && spared(node))
  }
  function onKeydown(event: KeyboardEvent): void {
    // Escape is Spotlight's, which keeps it from a dialog under it.
    if (event.key !== 'Escape' && !idle(event) && meant(event)) taken()
  }
  function onPointer(event: PointerEvent): void {
    if (event.type === 'pointercancel') touch = undefined // it became a scroll
    else if (event.type === 'pointerup') {
      if (touch === event.pointerId) taken()
      touch = undefined
    } else if (!meant(event)) return
    else if (event.pointerType === 'touch') touch = event.pointerId
    else taken()
  }

  const each = (act: 'addEventListener' | 'removeEventListener'): void => {
    window[act]('keydown', onKeydown as EventListener, true)
    for (const type of ['pointerdown', 'pointerup', 'pointercancel']) window[act](type, onPointer as EventListener, true)
  }
  return { on: () => each('addEventListener'), off: () => each('removeEventListener') }
}
