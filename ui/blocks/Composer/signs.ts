// The list a sign opens (@, #, /): it follows the caret, only the answer to the newest question
// counts, and the keys of the list come before those of the text.
import { ref, shallowRef, type Ref } from 'vue'
import { moveActive } from '../../listbox'
import type { Replacement } from '../Markdown/editing'
import { behind, find, type Behind, type ComposerOption, type ComposerTrigger } from './composer'

export function useSigns(field: Ref<HTMLTextAreaElement | null>, triggers: () => readonly ComposerTrigger[], replace: (edit: Replacement) => void) {
  const open = shallowRef<{ at: Behind; options: readonly ComposerOption[]; more: number }>()
  const active = ref(0)
  /** What stands there answers the letters before the last one. */
  const late = ref(false)
  let asked = 0
  /** Escape closed the list of this sign: it stays closed until another one is typed. */
  let shut: number | undefined

  async function look(): Promise<void> {
    const element = field.value
    const at = element && element.selectionStart === element.selectionEnd ? behind(element.value, element.selectionStart, triggers()) : undefined
    const question = ++asked
    if (!at) shut = undefined
    late.value = false
    if (!at || at.start === shut) return void (open.value = undefined)
    late.value = true
    let found: Awaited<ReturnType<typeof find>> = { options: [], more: 0 }
    try {
      found = await find(at)
    } catch { /* offline: no list, the text stays as typed */ }
    if (question !== asked) return
    late.value = false
    if (document.activeElement !== element) return
    open.value = found.options.length > 0 ? { at, ...found } : undefined
    active.value = 0
  }

  function close(): void {
    asked++
    late.value = false
    open.value = undefined
  }

  function choose(option: ComposerOption): void {
    const at = open.value?.at
    if (!at || !field.value) return
    close()
    const insert = option.run ? '' : `${option.insert ?? `${at.trigger.sign}${option.label}`} `
    const end = at.start + insert.length
    replace({ from: at.start, to: field.value.selectionStart, insert, start: end, end })
    option.run?.()
  }

  /** A key of the open list: true when it was one. */
  function onListKey(event: KeyboardEvent): boolean {
    const list = open.value
    if (!list) return false
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      active.value = moveActive(active.value, list.options.length, event.key) ?? 0
    } else if ((event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey) {
      // Nobody has seen what fits by now: the press chooses nothing, and sends nothing either.
      if (!late.value) choose(list.options[active.value]!)
    } else if (event.key === 'Escape') {
      event.stopPropagation()
      shut = list.at.start
      close()
    } else {
      return false
    }
    event.preventDefault()
    return true
  }

  return { open, active, late, look, close, choose, onListKey }
}
