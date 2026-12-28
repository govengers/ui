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
  const table = fitTable(rows, readersOf({ ...columns, units: settings.units ?? [], taxes: settings.taxes ?? [] }), columns.amount)
  if (settings.items === undefined && settings.search === undefined) return table
  const found = await Promise.all(table.map(({ patch }) => (patch.text ? find(patch.text, settings) : undefined)))
  return table.map(({ patch, wrong }, index): PastedLine => {
    const option = found[index]
    // What the table says about price and unit counts more than what the list says.
    if (option) return { patch: { ...brought(option), ...patch, text: option.text ?? option.label }, wrong }
    if (patch.text === undefined) return { patch, wrong }
    return { patch: { ...patch, item: null }, wrong: settings.itemsOnly ? { ...wrong, text: patch.text } : wrong }
  })
}

export interface LaidOver { lines: Line[]; /** The ones it went over, as they were. */ before: Line[]; added: string[]; wrong: Record<string, LineErrors> }

/** The table laid over the lines from `start` on. `ids` for the new ones; words and discounts between the lines stay. */
export function layOver(all: readonly Line[], start: number, table: readonly PastedLine[], ids: readonly string[], fresh: (index: number, lines: readonly Line[]) => Omit<Line, 'id'>): LaidOver {
  const lines = [...all]
  const laid: LaidOver = { lines, before: [], added: [], wrong: {} }
  table.forEach(({ patch, wrong }, index) => {
    const there = lines[start + index]
    const over = there !== undefined && !there.kind && laid.added.length === 0
    // What could not be read is empty: a 1 that nobody wrote would count.
    const empty = Object.fromEntries(Object.keys(wrong).map((of) => [of, of === 'unit' || of === 'tax' ? undefined : of === 'text' ? '' : null]))
    const line: Line = { ...(over ? there : fresh(start + index, lines)), ...patch, ...empty, id: over ? there.id : ids[index]! }
    if (over) laid.before.push(there)
    else laid.added.push(line.id)
    lines.splice(start + index, over ? 1 : 0, line)
    laid.wrong[line.id] = wrong
  })
  return laid
}
