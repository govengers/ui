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

/** Keeps `text` under `key` and brings it back; another key is another draft. `waiting` is a message that was held back and belongs to it. */
export function useDraft(key: () => string | undefined, text: Ref<string>, waiting: () => string | undefined): void {
  const whole = (): string => [waiting(), text.value].filter(Boolean).join('\n\n')
  watch(key, (now, before) => {
    if (before !== undefined) write(before, whole())
    if (now === undefined) return
    const kept = read(now)
    if (before !== undefined || (text.value === '' && kept !== '')) text.value = kept
  }, { immediate: true, flush: 'sync' })
  const save = (): void => {
    const now = key()
    if (now !== undefined) write(now, whole())
  }
  watch([text, waiting], save)
  onBeforeUnmount(save)
}
