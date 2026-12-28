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
}

/** A result that was chosen, and the group it came from. */
export interface RecentPick extends PaletteResult {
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
  /** Changes data at once: a stray Enter does not start it. */
  mutating?: boolean | undefined
  /** Cannot be taken back: it asks for a second Enter in its row. */
  danger?: boolean | undefined
}

/**
 * A search group over a list read whose resource has a searchable field: each search is one
 * query over the socket with `{ filter: { where, search }, limit }`.
 */
export function searchGroup<Query extends ListQuery, Item>(options: {
  key: string
  label: string
  icon?: IconName | undefined
  target: ReadTarget<Query, ListResponse<Item>>
  result: (item: Item) => PaletteResult
  /** A where clause kept beside the search, e.g. only open tasks. */
  where?: unknown
  /** Results per group (default 5). */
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
      const filter = options.where === undefined ? { search: text } : { where: options.where, search: text }
      const page = await connection.query(options.target, { filter, limit: options.limit ?? 5 } as Query, { signal })
      return { results: page.items.map(options.result), total: page.total }
    },
  }
}

/** "createCustomer" to "Create customer". */
export function humanize(name: string): string {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_.-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** What the open page bound with `useAgentAction`, as commands: those that need nothing more to be said. */
export function pageCommands(actions: readonly BoundAction[], known: readonly PaletteCommand[] = []): PaletteCommand[] {
  return actions
    .filter(({ name, params }) => Object.keys(params ?? {}).length === 0 && !known.some(({ action }) => action === name))
    .map(({ name, description, mutating, run }) => ({ id: `action:${name}`, label: humanize(name), hint: description, action: name, mutating, run: () => run({}) }))
}

const wordsOf = (text: string): string[] => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** How well a typed text finds a command: 3 the label begins with it, 2 each word begins one of the label's, 1 one of its other words, 0 not at all. */
export function fit(command: PaletteCommand, text: string): 0 | 1 | 2 | 3 {
  const typed = wordsOf(text)
  if (typed.length === 0) return 1
  const label = wordsOf(command.label)
  if (label.join(' ').startsWith(typed.join(' '))) return 3
  const begins = (among: readonly string[]): boolean => typed.every((word) => among.some((other) => other.startsWith(word)))
  if (begins(label)) return 2
  return begins([...label, ...wordsOf([command.hint, command.group, ...(command.words ?? [])].filter(Boolean).join(' '))]) ? 1 : 0
}

/** The commands a text finds, the best first, else in their order. */
export function matchCommands(commands: readonly PaletteCommand[], text: string): PaletteCommand[] {
  return commands.map((command) => ({ command, fits: fit(command, text) })).filter(({ fits }) => fits > 0).sort((a, b) => b.fits - a.fits).map(({ command }) => command)
}
