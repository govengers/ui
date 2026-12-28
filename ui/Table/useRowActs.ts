// What a press or a key on a row of a Table does: open it, make it the current one, tick it, unfold it,
// go to the next. A control in the row keeps its own keys and presses; a field gives Enter away.
import type { Ref } from 'vue'
import type { GroupLine, Line, RowLine } from './lines'
import type { TableKey } from './table'
import { tickBox, type useRowFocus } from './useRowFocus'
import type { useSelection } from '../selection'

export interface RowActOptions<Row> {
  lines: () => readonly Line<Row>[]
  focus: ReturnType<typeof useRowFocus>
  /** undefined while rows cannot be ticked. */
  selection: () => ReturnType<typeof useSelection> | undefined
  all: () => void
  /** undefined: this table has no current row. */
  current: Ref<TableKey | null | undefined>
  /** undefined: the first cell is a link, which is pressed instead. */
  open: () => ((row: Row) => void) | undefined
}

/** A press on one of these is no press on the row, and neither is one in a menu or a dialog that hangs in it. */
const own = 'a, button, input, select, textarea, label, summary, [contenteditable], [popover], dialog, .ui-table__select, .ui-table__actions, .ui-table__inside'
/** A field in a cell that is typed in; one that opens a list needs Enter itself. */
const field = '[data-edit] input:not([type="checkbox"], [type="radio"], [role="combobox"])'

export function useRowActs<Row>({ lines, focus, selection, all, current, open }: RowActOptions<Row>, folded: Ref<TableKey[]>, opened: Ref<TableKey[]>) {
  const lineOf = (element: HTMLElement | null): Line<Row> | undefined => lines().find((line) => line.id === element?.dataset['line'])
  /** Rows inside a row go with it: they have no box, and no key ticks them. */
  const ticks = (line: Line<Row> | undefined): line is RowLine<Row> => line?.kind === 'row' && line.level === 0 && selection() !== undefined
  const flip = (keys: TableKey[], key: TableKey): TableKey[] => (keys.includes(key) ? keys.filter((other) => other !== key) : [...keys, key])

  function unfold(line: GroupLine<Row> | RowLine<Row>): void {
    if (line.kind === 'group') folded.value = flip(folded.value, line.group.key)
    else opened.value = flip(opened.value, line.key)
  }

  /** Nothing else happens on a press, and there is something inside. */
  const unfolds = (element: HTMLElement, line: RowLine<Row>): boolean => line.opens && !open() && !element.querySelector('a[data-stop]')

  /** Its page, what the application does with it, or else what is inside it. */
  function follow(element: HTMLElement, line: RowLine<Row>, event: MouseEvent | KeyboardEvent): void {
    const { ctrlKey, metaKey, shiftKey } = event
    if (current.value !== undefined) current.value = line.key
    // The link itself, so that Ctrl and Cmd open another tab.
    element.querySelector('a[data-stop]')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey }))
    open()?.(line.row)
    // The second press of a double one would close it again.
    if (unfolds(element, line) && !(event.detail > 1 && current.value === undefined)) unfold(line)
  }

  /** A range, or a double press that opens, marks no text on its way. */
  function hold(event: MouseEvent): void {
    const element = focus.lineAt(event.target)
    const line = lineOf(element)
    if (!element || line?.kind !== 'row') return
    if (((event.shiftKey && selection()) || (event.detail > 1 && (current.value !== undefined || unfolds(element, line)))) && !(event.target as Element).closest('input:not([type="checkbox"]), textarea, [contenteditable]')) event.preventDefault()
  }

  function press(event: MouseEvent): void {
    const element = focus.lineAt(event.target)
    const line = lineOf(element)
    if (!element || line?.kind !== 'row' || (event.target as Element).closest(own)) return
    if (event.shiftKey && selection()) {
      focus.focus(element)
      if (ticks(line)) selection()!.extend(line.key)
      return
    }
    // Marking a text to copy it is no press.
    if (event.detail < 2 && window.getSelection()?.isCollapsed === false) return
    if (current.value === undefined) return follow(element, line, event)
    current.value = line.key
    // From here the arrow keys go on; the browser alone would give the focus to what holds the table.
    focus.focus(element)
    if (event.detail === 2) follow(element, line, event)
  }

  /** By key to another line: from box to box, from row to row, and what is current goes along. */
  function arrive(event: KeyboardEvent, goal: HTMLElement): void {
    const line = lineOf(goal)
    const box = (event.target as Element).matches(tickBox) && goal.querySelector<HTMLElement>(tickBox)
    if (box) box.focus()
    else focus.focus(goal)
    if (current.value !== undefined && line?.kind === 'row') current.value = line.key
  }

  /** The arrow into the text opens, then goes in; the other one closes, or goes out to what holds the row. */
  function sideways(event: KeyboardEvent, element: HTMLElement, line: Line<Row>): void {
    const inwards = (event.key === 'ArrowRight') !== (getComputedStyle(element).direction === 'rtl')
    if ((line.kind === 'group' || (line.kind === 'row' && line.opens)) && line.open !== inwards) return unfold(line)
    // What a row shows and what is still on its way are between the lines that a key can reach.
    const all = lines().filter((other): other is GroupLine<Row> | RowLine<Row> => other.kind === 'group' || other.kind === 'row')
    const level = (other: GroupLine<Row> | RowLine<Row>): number => (other.kind === 'group' ? -1 : other.level)
    const at = all.indexOf(line as RowLine<Row>)
    const near = inwards ? all[at + 1] : all.slice(0, at).reverse().find((other) => level(other) < level(all[at]!))
    if (!near || (inwards && level(near) <= level(all[at]!))) return
    const goal = focus.rows().find((other) => other.dataset['line'] === near.id)
    if (goal) arrive(event, goal)
  }

  function goTo(event: KeyboardEvent, line: Line<Row>, goal: HTMLElement): void {
    const next = lineOf(goal)
    // Over the head of a group and over the rows inside a row the range goes on.
    const from = ticks(line) ? line.key : selection()?.last()
    if (event.shiftKey && ticks(next) && from !== undefined) selection()!.step(from, next.key)
    arrive(event, goal)
  }

  /** Enter in a field that is typed in is done with it and goes to the same field of the next row, with Shift to the one before: a count, a price list. After the last one it does nothing, so it sends off no form by accident. */
  function onward(event: KeyboardEvent, element: HTMLElement): void {
    const place = [...element.children].indexOf((event.target as Element).closest('[data-edit]')!)
    const inputs = focus.rows().map((row) => row.children[place]?.querySelector<HTMLInputElement>(`:scope${field}`)).filter((input) => input && !input.disabled)
    if (inputs.length < 2) return
    event.preventDefault()
    const next = inputs[inputs.indexOf(event.target as HTMLInputElement) + (event.shiftKey ? -1 : 1)]
    next?.focus()
    next?.select()
  }

  function onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement
    const element = focus.lineAt(target)
    const line = lineOf(element)
    if (!element || !line || event.altKey) return
    if (event.key === 'Enter' && target.matches(field) && !event.isComposing && !event.defaultPrevented && !event.ctrlKey && !event.metaKey) return onward(event, element)
    const ticking = target.matches(tickBox)
    if (target !== element && !target.matches('[data-stop]') && !ticking) return
    const mod = event.ctrlKey || event.metaKey
    const goal = mod ? undefined : focus.goal(event.key, element)
    if (goal) goTo(event, line, goal)
    else if (mod && event.key.toLowerCase() === 'a' && selection()) all()
    else if (!mod && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) sideways(event, element, line)
    else if (ticking) return
    else if (event.key === ' ' && ticks(line)) selection()![event.shiftKey ? 'extend' : 'toggle'](line.key)
    // Consumed, so the same key press does not go on to what opens; a held Enter opens once.
    else if (event.key === 'Enter' && target === element && line.kind === 'row') { if (!event.repeat) follow(element, line, event) }
    else return
    event.preventDefault()
  }

  return { hold, press, onKey, unfold }
}
