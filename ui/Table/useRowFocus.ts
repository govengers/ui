// The keyboard in the rows of a Table. A line has one stop: its link, its button, the row itself, or else
// the box that ticks it. The arrow keys go from stop to stop; as one tab stop, Tab goes in at the row it left and out again after
// that row's own controls.
import { nextTick, onBeforeUpdate, onMounted, onUpdated, ref, watch, type Ref } from 'vue'
import { rememberFocus } from '../focus'

export interface RowFocusOptions {
  /** The ids of the lines, in their order. */
  lines: () => readonly string[]
  /** One tab stop for all rows. */
  oneStop: () => boolean
  /** The rows are tiles: some stand beside each other. */
  tiles: () => boolean
  /** The line that Tab goes to first. */
  home: () => string | undefined
}

export const tickBox = '.ui-table__select input'
/** What of a line takes the focus. */
export const stopOf = (line: Element): HTMLElement | null => line.querySelector<HTMLElement>('[data-stop]') ?? (line.hasAttribute('tabindex') ? line as HTMLElement : line.querySelector<HTMLElement>(tickBox))
const controls = 'a[href], button, input, select, textarea, [tabindex]'
/** PageDown goes as far as is seen between the head and the foot, less a row that stays in sight. */
function pageOf(line: HTMLElement): number {
  const box = line.closest<HTMLElement>('.ui-table__box')
  const high = box && box.scrollHeight > box.clientHeight + 1 ? box.clientHeight : window.innerHeight
  return line.offsetHeight === 0 ? 10 : Math.max(1, Math.floor(high / line.offsetHeight) - 4)
}

export function useRowFocus(body: Readonly<Ref<HTMLElement | null>>, { lines, oneStop, tiles, home }: RowFocusOptions) {
  const active = ref<string>()
  const rows = (): HTMLElement[] => [...(body.value?.querySelectorAll<HTMLElement>(':scope > [data-line]') ?? [])]
  const lineAt = (target: EventTarget | null): HTMLElement | null => {
    const line = (target as Element | null)?.closest<HTMLElement>('[data-line]') ?? null
    return line?.parentElement === body.value ? line : null
  }

  /** The line that something stands in, also in what a row shows under it. */
  const ownerOf = (target: Element | null): HTMLElement | null => lineAt(target) ?? lineAt(target?.closest('.ui-table__inside')?.previousElementSibling ?? null)

  /** What a row shows under it when it is open: its controls come and go with those of the row. */
  const insideOf = (line: HTMLElement): HTMLElement | null => (line.nextElementSibling?.matches('.ui-table__inside') ? line.nextElementSibling as HTMLElement : null)

  /** Which lines are done, and how; what stands in a row that is drawn again starts anew. */
  const parked = new WeakMap<HTMLElement, boolean>()
  const again = new Set<string>()

  /** Takes the controls of a line out of the order of Tab, or puts them back. */
  function set(line: HTMLElement, on: boolean): void {
    parked.set(line, on)
    for (const control of [line, ...line.querySelectorAll<HTMLElement>(controls), ...insideOf(line)?.querySelectorAll<HTMLElement>(controls) ?? []]) {
      const before = control.dataset['parked']
      if (on && before !== undefined) {
        delete control.dataset['parked']
        if (before) control.setAttribute('tabindex', before)
        else control.removeAttribute('tabindex')
      } else if (!on && before === undefined && control.tabIndex >= 0) {
        control.dataset['parked'] = control.getAttribute('tabindex') ?? ''
        control.tabIndex = -1
      }
    }
  }

  /** The one line that Tab goes to; undefined: to all of them. */
  function open(): string | undefined {
    const known = lines()
    // The current row may be on another page, or gone: then Tab goes to the first one.
    return oneStop() ? [active.value, home()].find((id) => id !== undefined && known.includes(id)) ?? known[0] : undefined
  }

  /** Only the line that Tab goes to keeps its controls in the order of Tab. */
  function park(): void {
    const only = open()
    for (const line of rows()) {
      const on = only === undefined || line.dataset['line'] === only
      // The head of a group and what a row shows when it is open are drawn with the whole list.
      if (parked.get(line) !== on || line.dataset['key'] === undefined || insideOf(line) || again.has(line.dataset['line']!)) set(line, on)
    }
    again.clear()
  }
  function drawnAgain(line: string): void {
    if (again.size === 0) void nextTick(() => again.size > 0 && park())
    again.add(line)
  }
  onMounted(park)
  onUpdated(park)
  // A row that gets another place is taken out and put in again, and loses the focus on the way.
  let held: Element | null = null
  onBeforeUpdate(() => { held = lineAt(document.activeElement) && document.activeElement })
  onUpdated(() => {
    if (held?.isConnected && document.activeElement === document.body) (held as HTMLElement).focus({ preventScroll: true })
    held = null
  })
  watch(active, park, { flush: 'post' })

  /** Among tiles an arrow goes where it points: to the next one, or to the nearest in the line above or below. */
  function beside(all: HTMLElement[], from: HTMLElement, key: string): HTMLElement | undefined {
    if (key === 'ArrowLeft' || key === 'ArrowRight') return all[all.indexOf(from) + ((key === 'ArrowRight') === (getComputedStyle(from).direction !== 'rtl') ? 1 : -1)]
    const tops = [...new Set(all.map((line) => line.offsetTop))].sort((one, other) => one - other)
    const top = tops[tops.indexOf(from.offsetTop) + (key === 'ArrowDown' ? 1 : -1)]
    const away = (line: HTMLElement): number => Math.abs(line.offsetLeft - from.offsetLeft)
    return all.filter((line) => line.offsetTop === top).sort((one, other) => away(one) - away(other))[0]
  }

  /** The line that a key leads to; undefined: the key is not for rows. */
  function goal(key: string, from: HTMLElement): HTMLElement | undefined {
    if (tiles() && key.startsWith('Arrow')) return beside(rows().filter((line) => stopOf(line)), from, key) ?? from
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      // The next one alone: of 500 rows the others are not asked.
      let next: Element | null = from
      do next = key === 'ArrowDown' ? next.nextElementSibling : next.previousElementSibling
      while (next && !(next.matches('[data-line]') && stopOf(next)))
      return next as HTMLElement | null ?? from
    }
    if (!['PageDown', 'PageUp', 'Home', 'End'].includes(key)) return undefined
    const all = rows().filter((line) => stopOf(line))
    const page = (key === 'PageDown' ? 1 : -1) * (tiles() ? 10 : pageOf(from))
    const to = key === 'Home' ? 0 : key === 'End' ? all.length - 1 : all.indexOf(from) + page
    return all[Math.max(0, Math.min(to, all.length - 1))]
  }

  function enter(event: FocusEvent): void {
    active.value = ownerOf(event.target as Element)?.dataset['line'] ?? active.value
  }
  /** The row that had the focus last. */
  const latest = (): HTMLElement | undefined => rows().find((line) => line.dataset['line'] === active.value)

  function focus(line: Element | undefined | null): void {
    const stop = line && stopOf(line)
    if (!stop) return
    active.value = (line as HTMLElement).dataset['line']
    stop.focus()
  }

  // A row that leaves with the focus in it, or in what it shows, hands it to the row that takes its place. A row that stays
  // takes it itself, when only that part closes or the button goes that opened it.
  watch(lines, (now) => {
    const held = document.activeElement
    const line = ownerOf(held)
    if (!line) return
    const stays = now.includes(line.dataset['line']!)
    const index = rows().indexOf(line)
    const back = stays ? undefined : rememberFocus()
    void nextTick(() => {
      if (stays && held!.isConnected) return
      const left = rows()
      const next = left[Math.min(index, left.length - 1)]
      const goal = stays ? latest() ?? next : next
      if (goal && stopOf(goal) && document.activeElement === document.body) focus(goal)
      else back?.()
    })
  })

  return { rows, lineAt, ownerOf, goal, focus, drawnAgain, enter, latest }
}
