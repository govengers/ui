// What a CommandPalette offers: groups of records it searches, commands it knows, and how a typed text
// finds a command. The marked option and the marked words are ui/listbox.ts.
import type { RouteLocationRaw } from 'vue-router'
import type { ListQuery, ListResponse, LiveConnection, ReadTarget } from '@/api/runtime'
import type { BoundAction } from '../../agent/registry'
import type { IconName } from '../../Icon/icons'
import { fold } from '../../listbox'
import type { Keys } from '../../shortcuts'

/** One record the palette found. */
export interface PaletteResult {
  id: string
  label: string
  /** What tells it from the others, behind its name: the town, the customer of an order. */
  hint?: string | undefined
  /** At the end of the row: an amount, a state in words. */
  detail?: string | undefined
  /** In place of the group's. */
  icon?: IconName | undefined
  /** The page it leads to, the one `@select` opens: then the row is a link, and a press with Ctrl or Cmd opens another tab. */
  to?: RouteLocationRaw | undefined
  /** What else the server looks in: the email, the contact. Where it was found by one of these, that one stands in place of the hint. */
  also?: readonly (string | null | undefined)[] | undefined
}

/** A result that was chosen, and the group it came from. */
export interface RecentPick extends Omit<PaletteResult, 'also'> {
  group: string
}

/** The results with the number there are in all; a bare list says nothing about more. */
export interface PaletteAnswer {
  results: PaletteResult[]
  total?: number | undefined
}
type Answer = PaletteResult[] | PaletteAnswer

/** A kind of record that is searched; for a list read build it with `searchGroup`. */
export interface PaletteGroup {
  key: string
  label: string
  icon?: IconName | undefined
  /** An array when everything is in memory: the list then follows in the same frame. */
  search: (connection: LiveConnection, text: string, signal: AbortSignal) => Answer | Promise<Answer>
  /** Milliseconds after the last key before it is asked. A server gets 150 (`searchGroup` sets it), memory none. */
  wait?: number | undefined
  /** What one of the recent picks is today, where that is in memory: it may have another name, or be done. undefined: it is not offered any more. Without it a recent pick stands there as it was chosen. */
  known?: ((id: string) => PaletteResult | undefined) | undefined
  /** The list with all of them, for the row behind the first few. */
  all?: ((text: string) => RouteLocationRaw) | undefined
}

/** Something to do or a place to go. It has `to`, `run` or `items`. */
export interface PaletteCommand {
  id: string
  /** A verb and a thing: "New order", "Go to Customers". */
  label: string
  /** Behind the label: what it does, where the label does not say it. */
  hint?: string | undefined
  /** At the end of the row: what is set now. */
  detail?: string | undefined
  icon?: IconName | undefined
  /** The shortcut that does the same, as `useShortcuts` has it. */
  keys?: Keys | undefined
  /** The heading it stands under while nothing is typed: "Go to". */
  group?: string | undefined
  /** Other words people type for it. */
  words?: readonly string[] | undefined
  /** The call behind it, as `data-action`; the page's agent action of that name is then not listed again. */
  action?: string | undefined
  to?: RouteLocationRaw | undefined
  run?: (() => unknown) | undefined
  /** What there is to choose behind it: the list goes one level down. */
  items?: readonly PaletteCommand[] | undefined
  /** The one of its level that is set. */
  checked?: boolean | undefined
  /** Changes data at once: a stray Enter only asks for a second one. */
  mutating?: boolean | undefined
  /** Cannot be taken back: it asks for a second Enter in its row. */
  danger?: boolean | undefined
}

/** An entry of a navigation, or a group of them; AppShell's `nav` is a list of these. */
export type PaletteNav = PalettePlace | { label: string; items: readonly PalettePlace[] }
export interface PalettePlace {
  label: string
  to: RouteLocationRaw
  icon?: IconName | undefined
  /** The shortcut that leads there. */
  keys?: Keys | undefined
  id?: string | undefined
}

/** The areas of an application as commands, under one heading. */
export const placesOf = (nav: readonly PaletteNav[], heading: string): PaletteCommand[] =>
  nav.flatMap((entry) => ('items' in entry ? entry.items : [entry])).map(({ id, ...place }) => ({ id: `place:${id ?? place.label}`, group: heading, label: place.label, to: place.to, icon: place.icon, keys: place.keys }))

/**
 * How near a name comes to a typed text: 5 it is the text, 4 it holds every word of it whole ("linde" in "Gasthof Zur
 * Linde"), 3 it begins with it, 2 its words begin with them, 1 they are somewhere inside, 0 it was found by something else.
 */
export function closeness(name: string, text: string): number {
  const [said, typed] = [wordsOf(name), wordsOf(text)]
  const [all, wanted] = [said.join(' '), typed.join(' ')]
  const every = (is: (other: string, word: string) => boolean): boolean => typed.every((word) => said.some((other) => is(other, word)))
  if (typed.length === 0) return 0
  if (all === wanted) return 5
  if (every((other, word) => other === word)) return 4
  if (all.startsWith(wanted)) return 3
  if (every((other, word) => other.startsWith(word))) return 2
  return typed.every((word) => all.includes(word)) ? 1 : 0
}

/** So many times what is shown is asked for, to find the best among them. */
const depth = 5

/**
 * A search group over a list read whose resource has a searchable field: each search is one
 * query over the socket with `{ filter: { where, search }, limit }`. The server sorts by its own order,
 * by name or by date, and Enter opens the first row: so more are asked for than shown, and the nearest stand on top.
 */
export function searchGroup<Query extends ListQuery, Item>(options: {
  key: string
  label: string
  icon?: IconName | undefined
  target: ReadTarget<Query, ListResponse<Item>>
  result: (item: Item) => PaletteResult
  /** A where clause kept beside the search, e.g. only open tasks. */
  where?: unknown
  /** Rows it shows (default 5); five times as many are asked for. */
  limit?: number | undefined
  all?: PaletteGroup['all']
}): PaletteGroup {
  return {
    key: options.key,
    label: options.label,
    icon: options.icon,
    wait: 150,
    all: options.all,
    search: async (connection, text, signal) => {
      const { where, limit = 5 } = options
      const page = await connection.query(options.target, { filter: where === undefined ? { search: text } : { where, search: text }, limit: limit * depth } as Query, { signal })
      // The name decides; between names that are equally near, or no names at all (numbers), what stands behind them.
      const near = page.items.map(options.result).map((result) => ({ result, by: closeness(result.label, text) * 10 + closeness(result.hint ?? '', text) })).sort((a, b) => b.by - a.by)
      return { results: near.slice(0, limit).map(({ result }) => result), total: page.total }
    },
  }
}

/** "createCustomer" to "Create customer". */
export function humanize(name: string): string {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_.-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** What the button of an action says on the page: its name in the words of whoever reads it. Undefined where the page shows none. */
export function saidOnPage(action: string): string | undefined {
  const button = [...document.querySelectorAll<HTMLElement>('button[data-action], a[data-action], [role^="menuitem"][data-action]')].find(({ dataset }) => dataset['action'] === action)
  const words = button?.cloneNode(true) as HTMLElement | undefined
  for (const keys of words?.querySelectorAll('.ui-kbd') ?? []) keys.remove()
  return (button?.getAttribute('aria-label') ?? words?.textContent)?.replace(/\s+/g, ' ').trim() || undefined
}

/** What the open page bound with `useAgentAction`, as commands: those that need nothing more to be said. The description is written for a model: it is read where the page has no words of its own, and found by everywhere. */
export function pageCommands(actions: readonly BoundAction[], known: readonly PaletteCommand[] = [], said = saidOnPage): PaletteCommand[] {
  return actions
    .filter(({ name, params }) => Object.keys(params ?? {}).length === 0 && !known.some(({ action }) => action === name))
    .map(({ name, description, mutating, run }) => {
      const label = said(name)
      return { id: `action:${name}`, label: label ?? humanize(name), hint: label === undefined ? description : undefined, words: [humanize(name), description], action: name, mutating, run: () => run({}) }
    })
}

const wordsOf = (text: string): string[] => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** How well a typed text finds a command: 3 the label begins with it, 2 each word begins one of the label's, 1 one of its other words, 0 not at all. */
export function fit(command: PaletteCommand, text: string): 0 | 1 | 2 | 3 {
  const typed = wordsOf(text)
  // Signs alone name nothing.
  if (typed.length === 0) return text.trim() === '' ? 1 : 0
  const label = wordsOf(command.label)
  if (label.join(' ').startsWith(typed.join(' '))) return 3
  const begins = (among: readonly string[]): boolean => typed.every((word) => among.some((other) => other.startsWith(word)))
  if (begins(label)) return 2
  return begins([...label, ...wordsOf([command.hint, command.group, ...(command.words ?? [])].filter(Boolean).join(' '))]) ? 1 : 0
}

/** The commands a text finds, the best first, else in their order. The one that is called just that before all that only begin so: the list is cut. */
export function matchCommands(commands: readonly PaletteCommand[], text: string): PaletteCommand[] {
  return commands.map((command) => ({ command, fits: fit(command, text) + (closeness(command.label, text) === 5 ? 1 : 0) })).filter(({ fits }) => fits > 0).sort((a, b) => b.fits - a.fits).map(({ command }) => command)
}
