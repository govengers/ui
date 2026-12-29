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

/** So long a click may come after the finger or the button is up, in ms; after a drag there is none. */
const late = 300

/**
 * Resolves once the press or key that is on its way has done on the page what it does there: something that came over the page
 * before its click, as the dock of a phone does, would take the click from what was pressed.
 */
function done(event: Event): Promise<void> {
  return new Promise(resolve => {
    let none: ReturnType<typeof setTimeout> | undefined
    const wait = (): void => { none ??= setTimeout(end, late) }
    const ends = ['click', 'auxclick', 'contextmenu', 'pointercancel', 'keyup']
    function end(): void {
      clearTimeout(none)
      window.removeEventListener('pointerup', wait, true)
      window.removeEventListener('blur', end)
      for (const type of ends) window.removeEventListener(type, end, true)
      setTimeout(resolve) // the page hears it after this
    }
    window.addEventListener('blur', end) // of the window: that of a field does not come up here
    for (const type of ends) window.addEventListener(type, end, true)
    // A button that is held down may be held for long.
    if (event.type === 'pointerdown') window.addEventListener('pointerup', wait, true)
    else wait()
  })
}

/** Listens for the person while a plan runs. `spared` are the agent's own controls and the button it waits on; the agent's own clicks are not `trusted`. */
export function takesOver(taken: () => void, spared: (node: Element) => boolean, trusted = (event: Event): boolean => event.isTrusted) {
  let touch: number | undefined
  let through: Promise<void> | undefined

  function take(event: Event): void {
    const own = through = done(event)
    void own.then(() => { if (through === own) through = undefined })
    taken()
  }
  function meant(event: Event): boolean {
    const node = event.target instanceof Element ? event.target : null
    return trusted(event) && !(node && spared(node))
  }
  function onKeydown(event: KeyboardEvent): void {
    // Escape is Spotlight's, which keeps it from a dialog under it.
    if (event.key !== 'Escape' && !idle(event) && meant(event)) take(event)
  }
  function onPointer(event: PointerEvent): void {
    if (event.type === 'pointercancel') touch = undefined // it became a scroll
    else if (event.type === 'pointerup') {
      if (touch === event.pointerId) take(event)
      touch = undefined
    } else if (!meant(event)) return
    else if (event.pointerType === 'touch') touch = event.pointerId
    else take(event)
  }

  const each = (act: 'addEventListener' | 'removeEventListener'): void => {
    window[act]('keydown', onKeydown as EventListener, true)
    for (const type of ['pointerdown', 'pointerup', 'pointercancel']) window[act](type, onPointer as EventListener, true)
  }
  return { on: () => each('addEventListener'), off: () => each('removeEventListener'), /** Until the press that took over is over; undefined where none is under way. */ through: () => through }
}
