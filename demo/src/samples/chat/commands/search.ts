// What was looked for stays at hand: the last five, before a letter is typed.
import { state, type Inverse } from '../state'

/** The same words again move to the front. */
export function rememberSearch({ text }: { text: string }): Inverse {
  const before = state.searches
  const words = text.trim()
  if (words === '') return () => undefined
  state.searches = [words, ...before.filter((each) => each.toLowerCase() !== words.toLowerCase())].slice(0, 5)
  return () => { state.searches = before }
}
