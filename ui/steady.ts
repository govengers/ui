// steady: a press counts for what stood there when the person decided to press. Where one action takes
// the place of another ("Submit" becomes "Mark as paid"), the second half of a double click, a held key
// or a quick second press would run the next one, which nobody has read yet.
import { watch } from 'vue'

/** Nobody has read a new label and decided within this time, in ms. */
export const unread = 500

export interface Steady {
  onPointerdownCapture: () => void
  onMousedownCapture: (event: MouseEvent) => void
  onClickCapture: (event: MouseEvent) => void
  onKeydownCapture: (event: KeyboardEvent) => void
  onSubmitCapture: (event: Event) => void
}

/**
 * For the box around the actions: `v-bind="steady"`. `what` names what stands there, for example the
 * labels, or undefined while nothing does; for a moment after something else took its place, presses in the box do nothing. Neither does the second click
 * of a double click, nor a key that is held.
 * `fresh`: the box came with its actions to the place of another one, as the next card of a stack does.
 */
export function useSteady(what: () => unknown, { fresh = false }: { fresh?: boolean } = {}): Steady {
  /** When the press began that is still down: let go after a change it was meant for what stood there before. */
  let begun: number | undefined
  // Where nothing stood, no press can have been meant for it.
  let changed = fresh ? performance.now() : -Infinity
  watch(what, (_, before) => { if (before !== undefined) changed = performance.now() }, { flush: 'post' })
  function swallow(event: Event): void {
    event.preventDefault()
    event.stopPropagation()
  }
  const isDeaf = (): boolean => performance.now() - changed < unread
  return {
    onPointerdownCapture: () => { begun = performance.now() },
    // A press that does nothing takes no focus either: it stays in the field that has just opened, or on
    // the state the record has now. A field that is pressed gets it, a label only with the click.
    onMousedownCapture: (event) => {
      if (isDeaf() && !(event.target as Element).closest('input, textarea, select, [contenteditable]')) event.preventDefault()
    },
    onClickCapture: (event) => {
      if (event.detail > 1 || isDeaf() || (begun !== undefined && begun < changed)) swallow(event)
      begun = undefined
    },
    onKeydownCapture: (event) => {
      if (!event.repeat) begun = performance.now()
      // A held Enter in a text of several lines writes; on a button it presses again and again.
      if (event.repeat && (event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLButtonElement) swallow(event)
    },
    // Ctrl or Cmd with Enter in a Textarea sends its form without a press on any button.
    onSubmitCapture: (event) => {
      if (isDeaf()) swallow(event)
    },
  }
}
