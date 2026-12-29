// steady: a press counts for what stood there when the person decided to press. Where one action takes
// the place of another ("Submit" becomes "Mark as paid"), the second half of a double click, a held key
// or a quick second press would run the next one, which nobody has read yet.
import { watch } from 'vue'

/** Nobody has read a new label and decided within this time, in ms. */
export const unread = 500

const fields = 'input, textarea, select, [contenteditable]'

export interface Steady {
  onPointerdownCapture: () => void
  onMousedownCapture: (event: MouseEvent) => void
  onClickCapture: (event: MouseEvent) => void
  onKeydownCapture: (event: KeyboardEvent) => void
  onSubmitCapture: (event: Event) => void
}

/** When something else took its place, in the time of performance.now(). Where nothing stood, no press can have been meant for it. */
function lastChange(what: () => unknown, fresh: boolean): () => number {
  let changed = fresh ? performance.now() : -Infinity
  watch(what, (_, before) => { if (before !== undefined) changed = performance.now() }, { flush: 'post' })
  return () => changed
}

/**
 * For a key that runs the action from anywhere on the page, where no box hears it: true while nobody can have read
 * what it would run now. The arguments are those of `useSteady`.
 */
export function useUnread(what: () => unknown, { fresh = false }: { fresh?: boolean } = {}): () => boolean {
  const changed = lastChange(what, fresh)
  return () => performance.now() - changed() < unread
}

/**
 * For the box around the actions: `v-bind="steady"`. `what` names what stands there, for example the
 * labels, or undefined while nothing does; for a moment after something else took its place, presses in the box do nothing. Neither does the second click
 * of a double click, nor a key that is held.
 * `fresh`: the box came with its actions to the place of another one, as the next card of a stack does.
 */
export function useSteady(what: () => unknown, { fresh = false }: { fresh?: boolean } = {}): Steady {
  /** When the press began that is still down, of the pointer and of the keys: let go after a change it was meant for what stood there before. */
  const begun: { pointer?: number | undefined; key?: number | undefined } = {}
  const changed = lastChange(what, fresh)
  function swallow(event: Event): void {
    event.preventDefault()
    event.stopPropagation()
  }
  const isDeaf = (): boolean => performance.now() - changed() < unread
  return {
    onPointerdownCapture: () => { begun.pointer = performance.now() },
    // A press that does nothing takes no focus either: it stays in the field that has just opened, or on
    // the state the record has now. A field that is pressed gets it, a label only with the click.
    onMousedownCapture: (event) => {
      if (isDeaf() && !(event.target as Element).closest(fields)) event.preventDefault()
    },
    onClickCapture: (event) => {
      // A click of the keys counts no presses. Each has its own: Shift that goes down meanwhile begins no press of the pointer.
      const by = event.detail > 0 ? 'pointer' : 'key'
      if (event.detail > 1 || isDeaf() || (begun[by] ?? Infinity) < changed()) swallow(event)
      begun[by] = undefined
    },
    onKeydownCapture: (event) => {
      // In a field these write.
      if (!event.repeat && (event.key === 'Enter' || event.key === ' ') && !(event.target as Element).closest(fields)) begun.key = performance.now()
      // A held Enter in a text of several lines writes; on a button it presses again and again.
      if (event.repeat && (event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLButtonElement) swallow(event)
    },
    // Ctrl or Cmd with Enter in a Textarea sends its form without a press on any button.
    onSubmitCapture: (event) => {
      if (isDeaf()) swallow(event)
    },
  }
}
