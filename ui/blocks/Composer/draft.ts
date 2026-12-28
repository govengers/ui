// What was written and not sent, one per conversation, for as long as the browser's tab is open: a
// panel that is closed, another conversation or a reload loses no sentence.
import { onBeforeUnmount, watch, type Ref } from 'vue'

const at = (key: string): string => `ui-draft:${key}`

function read(key: string): string {
  try {
    return sessionStorage.getItem(at(key)) ?? ''
  } catch {
    return '' // storage is refused: the draft lives as long as the field
  }
}

function write(key: string, text: string): void {
  try {
    if (text.trim() === '') sessionStorage.removeItem(at(key))
    else sessionStorage.setItem(at(key), text)
  } catch { /* as above */ }
}

/** Messages one after the other, as they stand in one field. */
export const joined = (...texts: readonly string[]): string => texts.filter(Boolean).join('\n\n')

/** `text` was refused after its conversation was left: it stands there again, in front of what was written since. */
export function giveBack(key: string, text: string): void {
  write(key, joined(text, read(key)))
}

/**
 * Keeps what is not sent under `key` and brings it back; another key is another draft. `whole` is all of it. `rest`, for
 * a conversation that is left, is the same without a message that is on its way: that one is a draft again only when it is
 * refused. Answers with the text it brought back, once.
 */
export function useDraft(key: () => string | undefined, text: Ref<string>, whole: () => string, rest: (of: string) => string): () => string | undefined {
  let brought: string | undefined
  watch(key, (now, before) => {
    if (before !== undefined) write(before, rest(before))
    if (now === undefined) return
    const kept = read(now)
    if (before !== undefined || (text.value === '' && kept !== '')) text.value = brought = kept
  }, { immediate: true, flush: 'sync' })
  watch(whole, (words) => {
    const now = key()
    if (now !== undefined) write(now, words)
  })
  onBeforeUnmount(() => {
    const now = key()
    if (now !== undefined) write(now, rest(now))
  })
  return () => {
    const text = brought
    brought = undefined
    return text
  }
}
