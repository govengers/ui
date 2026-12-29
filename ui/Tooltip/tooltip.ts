// Tooltip timing and the one-at-a-time rule (D90): module state, shared by every Tooltip. HoverCard
// takes the rules from here, too.

/** Milliseconds a hovering mouse or pen waits before the tooltip shows. */
export const tooltipDelay = 500
/** Milliseconds a tooltip survives after the pointer left, so the pointer can cross the gap to the panel. */
export const tooltipGrace = 100
/** Milliseconds after a tooltip in which the next one shows without waiting: somebody reads through a row of them. */
export const tooltipWarm = 300

/** `now`: without a farewell, because the next one takes its place. */
type Hide = (now?: boolean) => void

/** Of its kind only one is shown at a time: the one that shows hides the one before. Tooltip and HoverCard have one of these each. */
export function oneAtATime() {
  let hideShown: Hide | undefined
  let hiddenAt = -Infinity
  const waiting = new Set<() => void>()
  return {
    /** It will show after a while, unless another one does before: a timer must not take the place of what somebody has just asked for by key. */
    waits(cancel: () => void): void {
      waiting.add(cancel)
    },
    waitsNoMore(cancel: () => void): void {
      waiting.delete(cancel)
    },
    claim(hide: Hide): void {
      for (const cancel of [...waiting]) cancel()
      if (hideShown !== hide) hideShown?.(true)
      hideShown = hide
    },
    release(hide: Hide): void {
      if (hideShown !== hide) return
      hideShown = undefined
      hiddenAt = performance.now()
    },
    /** Another one is shown, or was a moment ago: the next follows at once. */
    isWarm: (): boolean => hideShown !== undefined || performance.now() - hiddenAt < tooltipWarm,
    /** As on a fresh page. Between two tests. */
    forget(): void {
      hiddenAt = -Infinity
      givenBack = arrow = false
      place = undefined
    },
  }
}

export const { waits, waitsNoMore, claim, release, isWarm, forget } = oneAtATime()

/** Triggers that a Tooltip is wrapped around: the one inside them, an icon-only Button's own, leaves them to it. */
export const wrapped = new WeakSet<Element>()

/** Hides a panel; the answer comes when it has faded, and the element can go. */
export async function away(panel: HTMLElement | null, now: boolean): Promise<void> {
  if (now) panel?.setAttribute('data-still', '')
  if (panel?.matches(':popover-open')) panel.hidePopover()
  await Promise.allSettled((panel?.getAnimations?.() ?? []).map(({ finished }) => finished))
}

/**
 * The focus was given back, not taken there: after Escape, Enter or the space bar a menu or a dialog
 * closed. Nobody asks what the button is that they have just used.
 */
export let givenBack = false
/** The last thing used was an arrow key. */
let arrow = false
/** Where the pointer went last. */
let place: { x: number; y: number } | undefined
if (typeof document !== 'undefined') {
  document.addEventListener('pointermove', ({ clientX: x, clientY: y }) => { place = { x, y } }, true)
  // A browser that fills in a form says `keydown` without a key.
  document.addEventListener('keydown', ({ key = '' }) => { givenBack = ['Escape', 'Enter', ' '].includes(key); arrow = key.startsWith('Arrow') }, true)
  document.addEventListener('pointerdown', () => { arrow = false }, true)
}

/**
 * A `pointerover` without a move: another page or a row that closed up brought this under a pointer that rests, and
 * nobody asks what it is. Where the pointer really goes the browser says `pointerover` first and the move after it.
 */
export const restsOver = ({ clientX, clientY }: PointerEvent): boolean => place?.x === clientX && place.y === clientY

/**
 * Focus that arrives in an open modal dialog from outside it, or from nowhere, is the dialog
 * moving focus while it opens: everything outside it is inert, so the user cannot have come from
 * there. Its first control shows no tooltip then, and one Escape closes the dialog.
 */
export function modalOpening(element: Element, from: Node | null): boolean {
  const dialog = element.closest('dialog')
  try {
    return !!dialog?.matches(':modal') && !dialog.contains(from)
  } catch {
    return false
  }
}

/**
 * True where the browser does not know `:focus-visible`, so keyboard users are never left out, and for
 * the radio an arrow key has gone to: Safari does not count that one.
 */
export function focusVisible(element: Element): boolean {
  try {
    return element.matches(':focus-visible') || (arrow && element.matches('input[type="radio"]'))
  } catch {
    return true
  }
}
