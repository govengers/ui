// tempo: the time and the curve of the look, for what a script moves. A token is text to a script, and
// not always the text that was written: a minifier makes .2s of 200ms. Where motion is reduced nothing
// travels, and what asks here need not ask again.

/** A CSS time in ms: '200ms', '.2s'. 0 for what is none. */
export const msOf = (time: string): number => (Number.parseFloat(time) || 0) * (/ms\s*$/.test(time) ? 1 : 1000)

export interface Tempo { duration: number; easing: string }

/** The options of `element.animate()`, from the tokens where the element stands. Undefined where nothing is to travel: leave it at its new place then. */
export function tempoOf(element: Element, time = '--ui-duration', ease = '--ui-ease'): Tempo | undefined {
  const style = getComputedStyle(element)
  const read = (token: string): string => style.getPropertyValue(token).trim()
  if (typeof element.animate !== 'function' || Number(read('--ui-motion')) === 0) return undefined
  return { duration: msOf(read(time)), easing: read(ease) || 'ease' }
}
