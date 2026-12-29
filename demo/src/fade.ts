// A new look fades over the old one as a whole (look-change.css). As long as it does, the browser gives every press to
// the html element, whatever lies under the pointer, and no `pointer-events` changes that. Whoever tries one look after
// the other would press the next one and see nothing happen. So a press ends the fade, and goes to what it was meant for.

/** Fades from what the page shows now to what it shows after `change`. */
export function fadeOver(change: () => Promise<void>): void {
  const fade = document.startViewTransition(change)
  const root = document.documentElement
  const pressed = ({ target }: PointerEvent): void => {
    if (target !== root) return
    fade.skipTransition()
    // It begins on the html element, so its click is one on that.
    window.addEventListener('click', (click) => {
      if (click.target !== root) return
      const meant = document.elementFromPoint(click.clientX, click.clientY)
      if (meant !== root) meant?.dispatchEvent(new MouseEvent('click', click))
    }, { capture: true, once: true })
  }
  window.addEventListener('pointerdown', pressed, true)
  // Skipped, it was never ready: nobody has to hear of that.
  fade.ready.catch(() => undefined)
  void fade.finished.finally(() => window.removeEventListener('pointerdown', pressed, true))
}
