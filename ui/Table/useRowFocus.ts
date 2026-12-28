// The keyboard in the rows of a Table. A line has one stop: its link, its button, or the row itself. The
// arrow keys go from stop to stop; as one tab stop, Tab goes in at the row it left and out again after
// that row's own controls.
import { nextTick, onBeforeUpdate, onMounted, onUpdated, ref, watch, type Ref } from 'vue'
import { rememberFocus } from '../focus'

export interface RowFocusOptions {
  /** The ids of the lines, in their order. */
  lines: () => readonly string[]
  /** One tab stop for all rows. */
  oneStop: () => boolean
  /** The line that Tab goes to first. */
  home: () => string | undefined
}

/** What of a line takes the focus. */
export const stopOf = (line: Element): HTMLElement | null => line.querySelector<HTMLElement>('[data-stop]') ?? (line.hasAttribute('tabindex') ? line as HTMLElement : null)
const controls = 'a[href], button, input, select, textarea, [tabindex]'
const page = 10

export function useRowFocus(body: Readonly<Ref<HTMLElement | null>>, { lines, oneStop, home }: RowFocusOptions) {
  const active = ref<string>()
  const rows = (): HTMLElement[] => [...(body.value?.querySelectorAll<HTMLElement>(':scope > [data-line]') ?? [])]
  const lineAt = (target: EventTarget | null): HTMLElement | null => {
    const line = (target as Element | null)?.closest<HTMLElement>('[data-line]') ?? null
    return line?.parentElement === body.value ? line : null
  }

  /** Only the line that Tab goes to keeps its controls in the order of Tab. */
  function park(): void {
    if (!body.value) return
    const known = lines()
    const wanted = oneStop() ? (active.value && known.includes(active.value) ? active.value : home() ?? known[0]) : undefined
    for (const line of rows()) {
      const on = wanted === undefined || line.dataset['line'] === wanted
      for (const control of [line, ...line.querySelectorAll<HTMLElement>(controls)]) {
        const parked = control.dataset['parked']
        if (on && parked !== undefined) {
          delete control.dataset['parked']
          if (parked) control.setAttribute('tabindex', parked)
          else control.removeAttribute('tabindex')
        } else if (!on && parked === undefined && control.tabIndex >= 0) {
          control.dataset['parked'] = control.getAttribute('tabindex') ?? ''
          control.tabIndex = -1
        }
      }
    }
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

  /** The line that a key leads to; undefined: the key is not for rows. */
  function goal(key: string, from: HTMLElement): HTMLElement | undefined {
    const all = rows().filter((line) => stopOf(line))
    const at = all.indexOf(from)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + page, PageUp: at - page, Home: 0, End: all.length - 1 }[key]
    return to === undefined ? undefined : all[Math.max(0, Math.min(to, all.length - 1))]
  }

  function focus(line: Element | undefined | null): void {
    const stop = line && stopOf(line)
    if (!stop) return
    active.value = (line as HTMLElement).dataset['line']
    stop.focus()
  }

  // A row that leaves with the focus in it hands it to the row that takes its place.
  watch(() => lines().join('\n'), (now) => {
    const line = lineAt(document.activeElement)
    if (!line || now.split('\n').includes(line.dataset['line']!)) return
    const index = rows().indexOf(line)
    const back = rememberFocus()
    void nextTick(() => {
      const left = rows()
      const next = left[Math.min(index, left.length - 1)]
      if (next && stopOf(next) && document.activeElement === document.body) focus(next)
      else back()
    })
  })

  return { rows, lineAt, goal, focus, enter: (event: FocusEvent) => { active.value = lineAt(event.target)?.dataset['line'] ?? active.value } }
}
