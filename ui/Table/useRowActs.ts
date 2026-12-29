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

  /** The press before this one: when, where, and on which line. */
  let before: { line: HTMLElement; at: number; x: number; y: number } | undefined
  /** That line is where it was pressed: nothing has moved. */
  const stands = ({ line, x, y }: NonNullable<typeof before>): boolean => {
    const { left, right, top, bottom } = line.getBoundingClientRect()
    return line.isConnected && x >= left && x <= right && y >= top && y <= bottom
  }
  /**
   * What the first press did may take its row away, and the next one comes up under the pointer: the second half of a double click
   * is not for that one, or it pays two invoices. By the time between them, as in SwipeRow, for the browser counts the presses of
   * somebody who works a list off as well. Rows that stood still take every press, and the keys have a `detail` of 0.
   */
  function once(event: MouseEvent): void {
    const line = focus.ownerOf(event.target as Element)
    if (!line || event.detail === 0) return
    const { timeStamp: at, clientX: x, clientY: y } = event
    const half = before !== undefined && line !== before.line && at - before.at < 350 && !stands(before)
    before = half ? { ...before!, at } : { line, at, x, y }
    if (!half) return
    event.preventDefault()
    event.stopPropagation()
  }

  /** The first press of a double one did it already. */
  let done = false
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
    // What the current row opened may lie over the list, as on a phone: one press opens it again. A link would leave the page.
    const again = event.detail < 2 && current.value === line.key && !element.querySelector('a[data-stop]')
    current.value = line.key
    // From here the arrow keys go on; the browser alone would give the focus to what holds the table.
    focus.focus(element)
    if (again || (event.detail === 2 && !done)) follow(element, line, event)
    done = again
  }

  /** By key to another line: from box to box, from row to row, and what is current goes along. */
  function arrive(event: KeyboardEvent, goal: HTMLElement): void {
    const line = lineOf(goal)
    const box = (event.target as Element).matches(tickBox) && goal.querySelector<HTMLElement>(tickBox)
    if (box) box.focus()
    else focus.focus(goal)
    if (current.value !== undefined && line?.kind === 'row') current.value = line.key
  }

  /** The arrow into the text opens, then goes in; the other one closes, or goes out to what holds the row. False: there is
      nothing to do, and the key is for what is around: a pane beside the list, a box that scrolls. */
  function sideways(event: KeyboardEvent, element: HTMLElement, line: Line<Row>): boolean {
    const inwards = (event.key === 'ArrowRight') !== (getComputedStyle(element).direction === 'rtl')
    if ((line.kind === 'group' || (line.kind === 'row' && line.opens)) && line.open !== inwards) {
      unfold(line)
      return true
    }
    // What a row shows and what is still on its way are between the lines that a key can reach.
    const all = lines().filter((other): other is GroupLine<Row> | RowLine<Row> => other.kind === 'group' || other.kind === 'row')
    const level = (other: GroupLine<Row> | RowLine<Row>): number => (other.kind === 'group' ? -1 : other.level)
    const at = all.indexOf(line as RowLine<Row>)
    const near = inwards ? all[at + 1] : all.slice(0, at).reverse().find((other) => level(other) < level(all[at]!))
    if (!near || (inwards && level(near) <= level(all[at]!))) return false
    const goal = focus.rows().find((other) => other.dataset['line'] === near.id)
    if (goal) arrive(event, goal)
    return goal !== undefined
  }

  function goTo(event: KeyboardEvent, line: Line<Row>, goal: HTMLElement): void {
    const next = lineOf(goal)
    if (event.shiftKey && selection()) {
      // Over the head of a group and over the rows inside a row the range goes on, from the row it came to there.
      const from = ticks(line) ? line.key : selection()!.anchor()
      const to = ticks(next) ? next.key : ticks(line) ? line.key : undefined
      if (from !== undefined && to !== undefined) selection()!.step(from, to)
    }
    arrive(event, goal)
  }

  /** Enter in a field that is typed in is done with it and goes to the same field of the next row, with Shift to the one before: a count, a price list. It sends off no form by accident, also not from the only field there is. */
  function onward(event: KeyboardEvent, element: HTMLElement): void {
    event.preventDefault()
    const input = event.target as HTMLInputElement
    const place = [...element.children].indexOf(input.closest('[data-edit]')!)
    const inputs = focus.rows().map((row) => row.children[place]?.querySelector<HTMLInputElement>(`:scope${field}`)).filter((each) => each && !each.disabled)
    const next = inputs[inputs.indexOf(input) + (event.shiftKey ? -1 : 1)]
    // The browser says `change` only when a field is left, or with the Enter that is taken from it here.
    if (!next) input.blur()
    ;(next ?? input).focus()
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
    // With Shift it is the page's: another month, for one.
    else if (!mod && !event.shiftKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) { if (!sideways(event, element, line)) return }
    else if (ticking) return
    // Held it ticks once, and does not flicker until the finger comes up.
    else if (event.key === ' ' && ticks(line)) { if (!event.repeat) selection()![event.shiftKey ? 'extend' : 'toggle'](line.key) }
    // Consumed, so the same key press does not go on to what opens; a held Enter opens once. With Ctrl or Cmd it is
    // another tab, and where the row is no link it belongs to whatever sends the ticked rows off.
    else if (event.key === 'Enter' && target === element && line.kind === 'row' && (!mod || element.querySelector('a[data-stop]'))) { if (!event.repeat) follow(element, line, event) }
    else return
    event.preventDefault()
  }

  return { once, hold, press, onKey, unfold }
}
