// What stands in the list of a CommandPalette, and in which order. Pure: the rows follow from what was
// found, what is known and what was typed.
import type { RouteLocationRaw } from 'vue-router'
import type { IconName } from '../../Icon/icons'
import type { Keys } from '../../shortcuts'
import { fold } from '../../listbox'
import { closeness, fit, matchCommands, type PaletteCommand, type PaletteGroup, type PaletteResult, type RecentPick } from './palette'
import type { FoundGroup } from './search'

export interface PaletteRow {
  id: string
  /** Before the label, where no heading says it: "Go to: Orders". */
  before?: string | undefined
  label: string
  icon?: IconName | undefined
  hint?: string | undefined
  detail?: string | undefined
  keys?: Keys | undefined
  /** The record behind it. */
  pick?: RecentPick | undefined
  /** The command behind it. */
  command?: PaletteCommand | undefined
  /** The list with all of a group. */
  to?: RouteLocationRaw | undefined
}
export interface PaletteSection {
  key: string
  label?: string | undefined
  rows: PaletteRow[]
}

export interface PaletteList {
  sections: PaletteSection[]
  /** What Enter opens when the person marked nothing. */
  first?: PaletteRow | undefined
}

export interface Offer {
  /** What stands in the field. */
  typed: string
  /** The text the records were found for; it may be a letter or two behind. */
  answered: string
  groups: readonly PaletteGroup[]
  found: readonly FoundGroup[]
  recent: readonly RecentPick[]
  commands: readonly PaletteCommand[]
  /** The command whose choices are shown, one level down. */
  level?: PaletteCommand | undefined
  words: { recent: string; commands: string; all: (n: number) => string; part: (n: number, total: number) => string }
}

/** So many commands beside what was found; above it fewer, so that the first records are in sight. */
const most = { above: 4, below: 8 } as const

export const rowOf = (command: PaletteCommand): PaletteRow =>
  ({ id: `command:${command.id}`, label: command.label, icon: command.icon, hint: command.hint, detail: command.detail, keys: command.keys, command })

/** The choices behind a command, for a text that names one of them: "dark" finds "Theme: Dark". */
function choices(commands: readonly PaletteCommand[], text: string): PaletteCommand[] {
  return commands.flatMap((command) => (command.items ?? [])
    .filter((item) => text.split(/\s+/).some((word) => word !== '' && fit(item, word) >= 2))
    .map((item) => ({ ...item, id: `${command.id}/${item.id}`, label: `${command.label}: ${item.label}`, icon: item.icon ?? command.icon })))
}

/** Records, a place, a form: what a stray Enter may open. */
export const isSafe = ({ command }: PaletteRow): boolean => !command?.mutating && !command?.danger

/** It is named, by words of its own label, and a stray Enter may open it. */
const isNamed = (command: PaletteCommand | undefined, text: string): boolean => command !== undefined && fit(command, text) >= 2 && isSafe(rowOf(command))

export function listOf(offer: Offer): PaletteList {
  const { typed, answered, groups, found, recent, commands, level, words } = offer
  const list = (sections: PaletteSection[], text: string): PaletteList => {
    const filled = sections.filter(({ rows }) => rows.length > 0)
    const late = found.filter((each) => each.late).map(({ key }) => key)
    return { sections: filled, first: text === '' && !level ? undefined : firstRow(filled, text, late) }
  }
  if (level) return list([{ key: 'level', rows: matchCommands(level.items ?? [], typed).map(rowOf) }], typed)

  const matching = (text: string): PaletteCommand[] => matchCommands([...commands, ...choices(commands, text)], text)
  const does = (text: string, limit: number): PaletteSection =>
    ({ key: 'commands', label: words.commands, rows: matching(text).slice(0, limit).map((command) => ({ ...rowOf(command), before: command.group })) })
  const records = (late: boolean): PaletteSection[] => found.filter((each) => each.late === late).map((each) => recordSection(each, groups, answered, words))

  // A place somebody names stands above the records and follows every letter: it is known here, and what
  // the server finds comes in below it.
  if (typed !== '' && isNamed(matching(typed)[0], typed)) return list([does(typed, most.above), ...records(false), ...records(true)], typed)
  // Everything else changes once, when the answers are there.
  if (answered !== '') return list([...records(false), does(answered, most.below), ...records(true)], answered)
  const headings = [...new Set(commands.map(({ group }) => group))]
  return list([
    { key: 'recent', label: words.recent, rows: recent.flatMap((pick) => recentRow(pick, groups)) },
    ...headings.map((group, index) => ({ key: `commands:${index}`, label: group ?? words.commands, rows: commands.filter((command) => command.group === group).map(rowOf) })),
  ], '')
}

/** Whether Enter has to wait for the answers: the marked row belongs to a text that was typed before. */
export const isAhead = (row: PaletteRow | undefined, typed: string): boolean => !isNamed(row?.command, typed)

/** Marks around a phrase are for the search: no row has them, and its words are marked without. */
export const unquoted = (text: string): string => text.replace(/["“”„«»]/g, ' ')

/** What a record was found by, when nothing in its row holds the words that were typed. */
function reason({ label, hint, detail }: PaletteResult, also: PaletteResult['also'], text: string): string | undefined {
  const row = fold([label, hint, detail].filter(Boolean).join(' '))
  const unseen = fold(unquoted(text)).split(/\s+/).filter((word) => word !== '' && !row.includes(word))
  return unseen.length === 0 ? undefined : also?.find((each) => each && unseen.some((word) => fold(each).includes(word))) ?? undefined
}

function recordSection({ key, results, total }: FoundGroup, groups: readonly PaletteGroup[], answered: string, words: Offer['words']): PaletteSection {
  const group = groups.find((each) => each.key === key)
  const rows = results.map(({ also, to, ...result }: PaletteResult): PaletteRow => ({ ...result, hint: reason(result, also, answered) ?? result.hint, id: `${key}:${result.id}`, icon: result.icon ?? group?.icon, pick: { group: key, ...result, ...(to === undefined ? {} : { to }) } }))
  const label = group?.label ?? key
  if (total <= results.length) return { key, label, rows }
  // More than these: a row leads to all of them, or the heading says it, or nobody would know.
  if (!group?.all) return { key, label: `${label}, ${words.part(results.length, total)}`, rows }
  return { key, label, rows: [...rows, { id: `${key}/all`, label: words.all(total), to: group.all(answered) }] }
}

/** Among the recent ones no heading says what a row is. */
function recentRow(pick: RecentPick, groups: readonly PaletteGroup[]): PaletteRow[] {
  const group = groups.find(({ key }) => key === pick.group)
  const now = group?.known === undefined ? pick : group.known(pick.id)
  if (now === undefined) return []
  const { label, hint, icon } = now
  return [{ id: `recent:${pick.group}:${pick.id}`, label, icon: icon ?? group?.icon, hint, detail: group?.label, pick: { group: pick.group, id: pick.id, label, hint, icon } }]
}

/**
 * The first row that is safe, before it the one whose whole name was typed, in whatever group; not in one that came late, or
 * the mark would jump. One that changes data only when nothing else is left and its own name was typed, all of it: whoever looks for
 * "Sensburg" has typed the beginning of "Send reminders". One that asks before it does it, from three letters on.
 */
function firstRow(sections: readonly PaletteSection[], text: string, late: readonly string[]): PaletteRow | undefined {
  const rows = sections.flatMap((section) => section.rows)
  const named = sections.filter(({ key }) => !late.includes(key)).flatMap((section) => section.rows).find((row) => isSafe(row) && closeness(row.label, text) === 5)
  const safe = named ?? rows.find(isSafe)
  if (safe) return safe
  const [only, second] = rows
  if (!only?.command || second) return undefined
  const meant = only.command.danger ? text.length >= 3 && fit(only.command, text) === 3 : closeness(only.label, text) === 5
  return meant ? only : undefined
}
