// useLineKeys: the way through the lines by keyboard. Tab is the browser's and goes from field to field.
// Enter goes to the same column of the next line, up and down go there from a number. What a key means
// in the field itself (a list that is open, a word that is deleted, a letter that is taken back) comes first.
import { nextTick, type Ref } from 'vue'
import { afterPress } from '../../Field/validity'
import { isTable, readTable } from './paste'
import type { Line, LineField } from './lines'
import type { LineEdits } from './useLineEdits'

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
interface Place { id: string; field: LineField; control: Control }

export function useLineKeys(root: Ref<HTMLElement | null>, edits: LineEdits, page: { lines: () => readonly Line[]; /** The lines are cards. */ narrow: () => boolean; open: (id: string | null) => void }) {
  const rowOf = (id: string): HTMLElement | null => root.value?.querySelector(`[data-line="${CSS.escape(id)}"]`) ?? null
  const controlIn = (id: string, field: LineField): Control | null => rowOf(id)?.querySelector(`[data-cell="${field}"] :is(input, select, textarea)`) ?? null

  function placeOf(target: EventTarget | null): Place | undefined {
    if (!(target instanceof Element) || !target.matches('input, select, textarea')) return undefined
    const id = target.closest<HTMLElement>('[data-line]')?.dataset['line']
    const field = target.closest<HTMLElement>('[data-cell]')?.dataset['cell'] as LineField | undefined
    return id === undefined || field === undefined ? undefined : { id, field, control: target as Control }
  }

  /** The focus goes into a field, once the page has drawn it. */
  function goTo(id: string, field: LineField = 'text'): void {
    page.open(id)
    void nextTick(() => (controlIn(id, field) ?? controlIn(id, 'text'))?.focus())
  }
  /** To where a step took place, as long as the focus is in the lines at all; without a field in the same column. */
  function show(id: string, field?: LineField): void {
    if (root.value?.contains(document.activeElement)) goTo(id, field ?? placeOf(document.activeElement)?.field)
  }
  /** A line is about to go with the button that deletes it: the focus moves on to the same button of its neighbour, never into a field, or a phone would open its keyboard. */
  function stepAside(id: string): void {
    const ids = page.lines().map((line) => line.id)
    const near = ids[ids.indexOf(id) + 1] ?? ids[ids.indexOf(id) - 1]
    const button = near === undefined ? undefined : rowOf(near)?.querySelector<HTMLElement>('[data-main], [data-remove]')
    ;(button ?? root.value)?.focus({ preventScroll: true })
  }

  /** The same column so many lines on; past rows without it, and from the last line to the empty row. */
  function goAlong({ id, field }: Place, by: 1 | -1): boolean {
    const ids = [...page.lines().map((line) => line.id), edits.next.value]
    for (let index = ids.indexOf(id) + by; ids[index] !== undefined; index += by) {
      const control = controlIn(ids[index]!, field) ?? (index === ids.length - 1 ? controlIn(ids[index]!, 'text') : null)
      if (!control) continue
      page.open(ids[index]!)
      void nextTick(() => control.focus())
      return true
    }
    return false
  }
  /** In a card the next field is the one below, and after the last one the next line. */
  function goOn(place: Place): void {
    const controls = [...rowOf(place.id)!.querySelectorAll<Control>('[data-cell] :is(input, select, textarea)')]
    const next = controls[controls.indexOf(place.control) + 1]
    if (next) return next.focus()
    page.open(null)
    goTo(edits.next.value)
  }

  // ---- What stood there when somebody came: for Escape, and to tell whose Ctrl and Z it is ----
  let came: { control: Control; value: string } | undefined
  /** A number is written without marks as soon as somebody is in it. */
  function notice(): void {
    void nextTick(() => {
      const control = placeOf(document.activeElement)?.control
      came = control && { control, value: control.value }
    })
  }
  function restore(control: Control): boolean {
    if (came?.control !== control || control.value === came.value) return false
    control.value = came.value
    control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
    if (!(control instanceof HTMLSelectElement)) control.select()
    return true
  }

  const mod = (event: KeyboardEvent): boolean => event.ctrlKey || event.metaKey

  /** Before the field hears it: a number would count up. */
  function onKeydownFirst(event: KeyboardEvent): void {
    const place = placeOf(event.target)
    if (!place || event.isComposing) return
    const key = event.key.toLowerCase()
    if (mod(event) && !event.altKey && (key === 'z' || key === 'y')) {
      // Letters that were typed in this field are the browser's to take back; after them it is the steps' turn.
      const typed = !(place.control instanceof HTMLSelectElement) && came?.control === place.control && came.value !== place.control.value
      if (typed) return
      const back = key === 'z' && !event.shiftKey
      // Nothing to do again: the browser may still know what was taken back in this field.
      if (!(back ? edits.undo() : edits.redo()) && !back) return
      event.preventDefault()
      event.stopPropagation()
      return void nextTick(notice)
    }
    // In a card minus and plus stand beside a quantity, and the arrows do what they do.
    if (page.narrow()) return
    if (place.control.getAttribute('role') !== 'spinbutton' && place.field !== 'price') return
    if (event.key === 'PageUp' || event.key === 'PageDown') return event.stopPropagation()
    if ((event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || mod(event) || event.altKey) return
    event.preventDefault()
    event.stopPropagation()
    if (!event.shiftKey) goAlong(place, event.key === 'ArrowUp' ? -1 : 1)
  }

  function onKeydown(event: KeyboardEvent): void {
    const place = placeOf(event.target)
    if (!place || event.defaultPrevented || event.isComposing || event.keyCode === 229) return
    const { id, field, control } = place
    const words = control instanceof HTMLTextAreaElement
    const used = (): void => {
      event.preventDefault()
      event.stopPropagation()
    }
    switch (event.key) {
      case 'Enter':
        // Ctrl or Cmd and Enter is the page's: "Issue".
        if (mod(event) || (event.altKey ? event.shiftKey : words && event.shiftKey)) return
        used()
        if (event.altKey) return void (id !== edits.next.value && goTo(edits.add({}, id)))
        if (page.narrow()) goOn(place)
        else if (id !== edits.next.value) goAlong(place, event.shiftKey ? -1 : 1)
        return
      case 'ArrowUp':
      case 'ArrowDown': {
        const by = event.key === 'ArrowUp' ? -1 : 1
        if (event.altKey && !mod(event) && !event.shiftKey) {
          used()
          const from = page.lines().findIndex((line) => line.id === id)
          if (from >= 0 && edits.move(id, from + by, true)) keep(control)
          return
        }
        if (event.altKey || mod(event) || event.shiftKey || !words) return
        // Out of the first or the last line of the words, not out of their middle.
        const { selectionStart, selectionEnd, value } = control
        if (selectionStart !== selectionEnd || (by < 0 ? value.slice(0, selectionStart) : value.slice(selectionEnd)).includes('\n')) return
        // Words that wrap without a break in them have lines, too.
        if (wraps(control) && (by < 0 ? selectionStart > 0 : selectionEnd < value.length)) return
        if (goAlong(place, by)) used()
        return
      }
      case 'd':
      case 'D': {
        // As in a program for drawing or for notes; the browser would make a bookmark.
        if (!mod(event) || event.altKey || event.shiftKey) return
        used()
        const copy = edits.duplicate(id)
        if (copy) goTo(copy, field)
        return
      }
      case 'Backspace': {
        // In words it deletes the word or the line of text first, as everywhere.
        if (!mod(event) || event.altKey || event.shiftKey || id === edits.next.value) return
        const text = control instanceof HTMLTextAreaElement || (control instanceof HTMLInputElement && field === 'text')
        if (text && ((control as HTMLInputElement).selectionEnd ?? 0) > 0) return
        used()
        const lines = page.lines()
        const index = lines.findIndex((line) => line.id === id)
        const neighbour = lines[index + 1] ?? lines[index - 1]
        edits.remove(id)
        goTo(neighbour?.id ?? edits.next.value, neighbour && !neighbour.kind ? field : 'text')
        return
      }
      case 'Escape':
        if (restore(control)) used()
    }
  }

  function wraps(control: HTMLTextAreaElement): boolean {
    const height = parseFloat(getComputedStyle(control).lineHeight)
    return control.clientHeight >= 2 * height
  }

  /** A row that is put elsewhere in the page loses the focus on its way. */
  function keep(control: Control): void {
    const words = control instanceof HTMLSelectElement ? undefined : [control.selectionStart, control.selectionEnd] as const
    void nextTick(() => {
      if (document.activeElement === control) return control.scrollIntoView({ block: 'nearest' })
      control.focus()
      if (words) (control as HTMLInputElement).setSelectionRange(...words)
    })
  }

  // ---- Cells from a spreadsheet ----
  async function onPaste(event: ClipboardEvent): Promise<void> {
    const place = placeOf(event.target)
    const text = event.clipboardData?.getData('text/plain') ?? ''
    if (!place || !text || page.lines().find((line) => line.id === place.id)?.kind) return
    // Several numbers under each other are a column, wherever they come from.
    const column = place.field !== 'text' && readTable(text).length > 1
    if (!column && !isTable(text, event.clipboardData!.getData('text/html'))) return
    event.preventDefault()
    event.stopPropagation()
    const wrong = await edits.paste(readTable(text), place.id, place.field)
    if (wrong) goTo(wrong.id, wrong.field)
  }

  // ---- Leaving a line ----
  function onFocusout(event: FocusEvent): void {
    const id = (event.target as Element).closest<HTMLElement>('[data-line]')?.dataset['line']
    const to = event.relatedTarget as Element | null
    edits.close()
    // The window lost the focus, not the line.
    if (id === undefined || rowOf(id)?.contains(to) || document.activeElement === event.target) return
    // The press that left it lands first: a row that closes up under it would take the click elsewhere.
    afterPress(() => {
      if (!rowOf(id)?.contains(document.activeElement)) edits.leave(id)
    })
  }

  return { placeOf, goTo, show, stepAside, onFocusin: notice, onFocusout, onPaste, onKeydown, onKeydownFirst }
}
