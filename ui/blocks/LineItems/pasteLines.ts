// pasteLines: the cells of a table as lines. They go over the lines that are there, from the one with the
// focus down, and on into new ones. What could not be read stays empty: a guess is an error nobody sees.
import { fold } from '../../listbox'
import type { LineSettings } from './context'
import type { Line, LineErrors, LineField, LineOption } from './lines'
import { fitTable, readersOf, type PastedLine } from './paste'

/** What an article brings into a line. */
export const brought = (option: LineOption): Partial<Line> => ({
  item: option.value, text: option.text ?? option.label,
  ...(option.unit !== undefined && { unit: option.unit }), ...(option.price !== undefined && { price: option.price }), ...(option.tax !== undefined && { tax: option.tax }),
})

/** The one article a text names, by its label, its number (`hint`) or its value. */
async function find(text: string, { items, search }: LineSettings): Promise<LineOption | undefined> {
  const names = ({ label, hint, value }: LineOption): boolean => [label, hint, String(value)].some((name) => name !== undefined && fold(name.trim()) === fold(text.trim()))
  const options = search ? await search(text, new AbortController().signal).then((found) => found.options as LineOption[], () => []) : items ?? []
  const [found, ...others] = options.filter(names)
  return others.length > 0 ? undefined : found
}

/** The rows as changes to lines, for these columns; a text that is an article becomes it. `amount`: the head over amounts. */
export async function readLines(rows: readonly string[][], settings: LineSettings, columns: { fields: readonly LineField[]; locale: string; digits: number; title: (field: LineField) => string; amount: string }): Promise<PastedLine[]> {
  const table = fitTable(rows, readersOf({ ...columns, currency: settings.currency, units: settings.units ?? [], taxes: settings.taxes ?? [] }), columns.amount)
  if (settings.items === undefined && settings.search === undefined) return table
  const found = await Promise.all(table.map(({ patch }) => (patch.text ? find(patch.text, settings) : undefined)))
  return table.map((row, index): PastedLine => {
    const { patch, wrong } = row
    const option = found[index]
    // What the table says about price and unit counts more than what the list says.
    if (option) return { ...row, patch: { ...brought(option), ...patch, text: option.text ?? option.label } }
    if (patch.text === undefined) return row
    return { ...row, patch: { ...patch, item: null }, wrong: settings.itemsOnly ? { ...wrong, text: patch.text } : wrong }
  })
}

export interface LaidOver { lines: Line[]; /** The ones it went over, as they were. */ before: Line[]; added: string[]; wrong: Record<string, LineErrors> }

const isSame = (a: Line, b: Line): boolean => (Object.keys({ ...a, ...b }) as (keyof Line)[]).every((key) => a[key] === b[key])

/** The table laid over the lines from `start` on. `ids` for the new ones; words and discounts between the lines stay, and so does a line that is no longer as it was in `seen`, when it was pasted. An empty row passes over a line, and makes none. */
export function layOver(all: readonly Line[], start: number, table: readonly PastedLine[], ids: readonly string[], fresh: (index: number, lines: readonly Line[]) => Omit<Line, 'id'>, seen: readonly Line[]): LaidOver {
  const lines = [...all]
  const laid: LaidOver = { lines, before: [], added: [], wrong: {} }
  let at = start
  table.forEach(({ patch, wrong, blank }, index) => {
    const there = lines[at]
    const over = there !== undefined && !there.kind && laid.added.length === 0 && seen.some((line) => isSame(line, there))
    if (blank) {
      if (over) at += 1
      return
    }
    // What could not be read is empty: a 1 that nobody wrote would count.
    const empty = Object.fromEntries(Object.keys(wrong).map((of) => [of, of === 'unit' || of === 'tax' ? undefined : of === 'text' ? '' : null]))
    const line: Line = { ...(over ? there : fresh(at, lines)), ...patch, ...empty, id: over ? there.id : ids[index]! }
    if (over) laid.before.push(there)
    else laid.added.push(line.id)
    lines.splice(at, over ? 1 : 0, line)
    at += 1
    laid.wrong[line.id] = wrong
  })
  return laid
}

/** The paste taken back: what still stands there as it was pasted. What was put right by hand since stays. */
export function liftOff(all: readonly Line[], { lines, before, added }: LaidOver): Line[] {
  return all.filter(({ id }) => !added.includes(id)).map((line) => {
    const [was, laid] = [before, lines].map((list) => list.find(({ id }) => id === line.id))
    if (!was || !laid) return line
    const keys = (Object.keys({ ...was, ...laid }) as (keyof Line)[]).filter((key) => line[key] === laid[key])
    return { ...line, ...Object.fromEntries(keys.map((key) => [key, was[key]])) }
  })
}
