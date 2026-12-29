// The list a sign opens (@, #, /): it follows the caret, only the answer to the newest question
// counts, and the keys of the list come before those of the text.
import { onBeforeUnmount, ref, shallowRef, type Ref } from 'vue'
import { moveActive } from '../../listbox'
import type { Replacement } from '../Markdown/editing'
import { behind, find, type Behind, type ComposerOption, type ComposerTrigger } from './composer'

export function useSigns(field: Ref<HTMLTextAreaElement | null>, triggers: () => readonly ComposerTrigger[], replace: (edit: Replacement) => void, send: () => void) {
  const open = shallowRef<{ at: Behind; options: readonly ComposerOption[]; more: number }>()
  const active = ref(0)
  /** What stands there answers the letters before the last one. */
  const late = ref(false)
  let asked = 0
  /** The sign it is looked for. */
  let sought: number | undefined
  /** Escape closed the list of this sign: it stays closed until another one is typed. */
  let shut: number | undefined
  /** Enter was pressed before anybody knew what fits. */
  let entered = false

  async function look(): Promise<void> {
    const element = field.value
    const at = element && element.selectionStart === element.selectionEnd ? behind(element.value, element.selectionStart, triggers()) : undefined
    const question = ++asked
    entered = false
    sought = at?.start
    // The list of another sign: a press in it would write over what stands between the two.
    if (at?.start !== open.value?.at.start) open.value = undefined
    if (!at) shut = undefined
    late.value = false
    if (!at || at.start === shut) return void (open.value = undefined)
    late.value = true
    let found: Awaited<ReturnType<typeof find>> = { options: [], more: 0 }
    let known = true
    try {
      found = await find(at)
    } catch {
      known = false // offline: no list, the text stays as typed
    }
    if (question !== asked) return
    late.value = false
    if (document.activeElement !== element) return
    open.value = found.options.length > 0 ? { at, ...found } : undefined
    active.value = 0
    const enter = entered && known && !open.value
    entered = false
    if (enter) send()
  }

  function close(): void {
    asked++
    late.value = false
    open.value = undefined
    entered = false
  }
  onBeforeUnmount(close)
  /** Another text stands in the field: nothing of the one before counts. */
  function reset(): void {
    close()
    shut = undefined
  }

  function choose(option: ComposerOption): void {
    const at = open.value?.at
    close()
    // The text may be another one by now: a draft that was brought back.
    if (!at || !field.value?.value.startsWith(at.trigger.sign, at.start)) return
    const insert = option.run ? '' : `${option.insert ?? `${at.trigger.sign}${option.label}`} `
    const end = at.start + insert.length
    replace({ from: at.start, to: field.value.selectionStart, insert, start: end, end })
    option.run?.()
  }

  /**
   * A key of the open list, or of one that is on its way: true when it was one. `sends`: Enter sends the text. While nobody
   * knows yet what fits it waits: a list that comes is shown first, where nothing fits the text goes out. A second press sends.
   */
  function onListKey(event: KeyboardEvent, sends: boolean): boolean {
    const list = open.value
    if (event.key === 'Escape' && (list || late.value)) {
      event.stopPropagation()
      shut = sought
      close()
    } else if (late.value && event.key === 'Enter' && !event.shiftKey && sends) {
      if (entered && !event.repeat) {
        close()
        return false
      }
      entered = true
    } else if (!list) {
      return false
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      active.value = moveActive(active.value, list.options.length, event.key) ?? 0
    } else if ((event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey) {
      // Nobody has seen what fits by now: the press chooses nothing.
      if (!late.value) choose(list.options[active.value]!)
    } else {
      return false
    }
    event.preventDefault()
    return true
  }

  return { open, active, late, look, close, reset, choose, onListKey }
}
