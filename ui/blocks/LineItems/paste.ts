// paste: cells copied in a spreadsheet, and which of them belongs into which column of the lines. They
// fill from where they are pasted, to the right and down. A column goes where its head says, else to the
// next one that can read it, so a table without units, or with the amounts at its end, needs no rearranging.
import { currenciesIn, isForeign, parseAmount } from '../../amount'
import { fold } from '../../listbox'
import { amountOf, type Line, type LineErrors, type LineField, type Tax } from './lines'

/** Reads the cells of one column. What it cannot read is undefined. */
export interface CellReader { field: LineField; /** The head of the column. */ title?: string | undefined; read: (cell: string) => Partial<Line> | undefined; /** It belongs here, and still nobody may take it: a price in another currency. */ meant?: ((cell: string) => boolean) | undefined }
export interface PastedLine {
  patch: Partial<Line>
  /** What stood in a cell that could not be read. */
  wrong: LineErrors
  /** A row with nothing in it: the line in its place stays as it is. */
  blank?: true | undefined
  /** Of the first one: the row above it, which was taken for the heads of the columns and is no line. */
  head?: string | undefined
  /** Of the first one: columns that nothing here can read, each by the first of its cells. */
  left?: string | undefined
}

const isEmpty = (row: readonly string[]): boolean => row.every((cell) => cell === '')

/**
 * Rows and cells of what a spreadsheet puts on the clipboard. A cell with a tab, a line break or a quote in it comes in
 * quotes. Rows with nothing in them count, or what stands below them would move up to the wrong line; only at the end they do not.
 */
export function readTable(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  const end = (): void => {
    rows.at(-1)!.push(cell.trim())
    cell = ''
  }
  const all = text.replace(/\r\n?/g, '\n')
  for (let at = 0; at < all.length; at++) {
    const sign = all[at]!
    if (quoted) {
      if (sign !== '"') cell += sign
      else if (all[at + 1] === '"') cell += all[++at]!
      else quoted = false
    } else if (sign === '"' && cell === '' && /"(\t|\n|$)/.test(all.slice(at + 1))) quoted = true
    else if (sign === '\t') end()
    else if (sign === '\n') {
      end()
      rows.push([])
    } else cell += sign
  }
  end()
  while (rows.length > 0 && isEmpty(rows.at(-1)!)) rows.pop()
  return rows
}

/** Whether a text is cells and not one text: it has a tab, or the clipboard says that it was a table. */
export function isTable(text: string, html: string): boolean {
  const cells = readTable(text)
  return cells.length > 0 && (cells.some((row) => row.length > 1) || (cells.length > 1 && /<t[dr]\b/i.test(html)))
}

export interface ReaderOptions { fields: readonly LineField[]; locale: string; /** A price in another one is not read. */ currency: string; /** Decimals of a price. */ digits: number; units: readonly { value: string | number; label: string }[]; taxes: readonly Tax[]; title?: ((field: LineField) => string) | undefined }

const plain = (text: string): string => fold(text).replace(/[\s.]/g, '')

/** How the cells of each column are read. */
export function readersOf({ fields, locale, currency, digits, units, taxes, title }: ReaderOptions): CellReader[] {
  const number = (cell: string, decimals: number): number | undefined => {
    const whole = parseAmount(cell, locale, decimals)
    return typeof whole === 'number' ? whole / 10 ** decimals : undefined
  }
  const unitOf = (cell: string): string | undefined => {
    const unit = units.find(({ value, label }) => plain(label) === plain(cell) || plain(String(value)) === plain(cell))
    return unit === undefined ? undefined : String(unit.value)
  }
  const percent = (cell: string): number | undefined => (currenciesIn(cell).length > 0 ? undefined : number(cell.replace(/\s*%\s*$/, ''), 3))
  const reads: Record<LineField, CellReader['read']> = {
    text: (cell) => ({ text: cell }),
    quantity: (cell) => {
      // Three capitals are no currency here: "15 MIN" is not 15 of another unit.
      const quantity = currenciesIn(cell).length > 0 ? undefined : number(cell, 3)
      if (quantity !== undefined) return { quantity }
      // "1,500 pcs" in one cell.
      const [, digitsOf, word] = /^([\d.,\s'’−-]+?)\s*(\p{L}.*)$/u.exec(cell) ?? []
      const both = digitsOf === undefined ? undefined : number(digitsOf, 3)
      const unit = word === undefined ? undefined : unitOf(word)
      return both === undefined || unit === undefined ? undefined : { quantity: both, unit }
    },
    unit: (cell) => {
      const unit = unitOf(cell)
      return unit === undefined ? undefined : { unit }
    },
    price: (cell) => {
      const price = isForeign(cell, currency) ? undefined : parseAmount(cell, locale, digits)
      return typeof price === 'number' ? { price } : undefined
    },
    discount: (cell) => {
      const discount = percent(cell)
      return discount === undefined || discount < 0 || discount > 100 ? undefined : { discount }
    },
    tax: (cell) => {
      const named = taxes.filter(({ label, value }) => plain(label) === plain(cell) || plain(value) === plain(cell))
      const rate = percent(cell)
      // 0.19 is what a cell holds that shows 19 %.
      const rated = taxes.filter((tax) => rate !== undefined && (tax.rate === rate || (!cell.includes('%') && rate > 0 && rate < 1 && tax.rate === Math.round(rate * 1e5) / 1e3)))
      const [found, ...others] = named.length > 0 ? named : rated
      return found === undefined || others.length > 0 ? undefined : { tax: found.value }
    },
  }
  const meant = (cell: string): boolean => isForeign(cell, currency) && typeof parseAmount(cell, locale, digits) === 'number'
  return fields.map((field) => ({ field, title: title?.(field), read: reads[field], ...(field === 'price' && { meant }) }))
}

const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from) }, (_, index) => from + index)
const numeric = (cell: string | undefined): boolean => cell !== undefined && /\d/.test(cell) && !/\p{L}{2}/u.test(cell)

/** 1, 2, 3 in front of texts: the numbers of the lines, which these lines have of their own. */
function isNumbering(rows: readonly string[][]): boolean {
  const counted = rows.slice(numeric(rows[0]?.[0]) ? 0 : 1)
  const first = parseInt(counted[0]?.[0] ?? '', 10)
  return counted.length > 0 && counted.every((row, index) => /^\d+\.?$/.test(row[0] ?? '') && parseInt(row[0]!, 10) === first + index) && counted.some((row) => row[1] !== undefined && row[1] !== '' && !numeric(row[1]))
}

/** The columns by what stands over them, where that are names of these lines. One alone may be a word like any other. */
function named(head: readonly string[], readers: readonly CellReader[]): Map<number, CellReader> {
  const found = readers.flatMap((reader): [number, CellReader][] => {
    const at = head.findIndex((cell) => cell !== '' && reader.title !== undefined && plain(cell) === plain(reader.title))
    return at < 0 ? [] : [[at, reader]]
  })
  return new Map(found.length > 1 ? found : [])
}

/** Whether a column is what the rows come to: quantity times price, as far as they are read. */
function isAmounts(rows: readonly string[][], at: number, plan: readonly { at: number; reader: CellReader }[], price: CellReader | undefined): boolean {
  const right = rows.filter((row) => {
    const line: Partial<Line> = Object.assign({}, ...plan.map((column) => column.reader.read(row[column.at] ?? '')))
    const [amount, stands] = [amountOf(line), price?.read(row[at] ?? '')?.price]
    return amount !== null && stands != null && Math.abs(amount - stands) <= Math.max(1, Math.abs(amount) * 0.005)
  })
  return right.length > 0 && right.length * 2 >= rows.filter((row) => numeric(row[at])).length
}

/** The rows as changes to lines, for the columns from the pasted one on. `worked`: the head over amounts, which are worked out here. */
export function fitTable(table: readonly string[][], readers: readonly CellReader[], worked?: string): PastedLine[] {
  const rows = table.filter((row) => !isEmpty(row))
  const from = readers[0]?.field === 'text' && isNumbering(rows) ? 1 : 0
  const width = Math.max(0, ...rows.map((row) => row.length))
  const cellsAt = (at: number): string[] => rows.map((row) => row[at] ?? '').filter(Boolean)
  const belongs = ({ read, meant }: CellReader, cell: string): boolean => read(cell) !== undefined || meant?.(cell) === true
  const reads = (reader: CellReader, at: number): boolean => cellsAt(at).filter((cell) => belongs(reader, cell)).length * 2 >= cellsAt(at).length
  const tax = readers.find(({ field }) => field === 'tax')
  const plan: { at: number; reader: CellReader }[] = []
  const names = rows.length > 1 ? named(rows[0]!, readers) : new Map<number, CellReader>()
  const taken = [...names.values()]
  let next = 0
  const left: string[] = []
  for (let at = from; at < width; at++) {
    if (cellsAt(at).length === 0 || (names.size > 0 && worked !== undefined && plain(rows[0]![at] ?? '') === plain(worked))) continue
    let reader = names.get(at) ?? readers.slice(next).find((each) => !taken.includes(each) && reads(each, at))
    const bare = !names.has(at) && !cellsAt(at).some((cell) => cell.includes('%'))
    const comes = bare && isAmounts(rows, at, plan, readers.find(({ field }) => field === 'price'))
    if (!reader) {
      if (!comes) left.push(cellsAt(at)[0]!)
      continue
    }
    // One column of percentages that are all rates of a tax is the tax and no discount.
    if (reader.field === 'discount' && !names.has(at) && tax && !taken.includes(tax) && reads(tax, at) && !range(at + 1, width).some((later) => cellsAt(later).length > 0 && reads(tax, later))) reader = tax
    // Bare numbers after the price are mostly what the row comes to. Read as a discount or a rate they would change
    // every amount, and nobody would see why: only a head, a % or the cell they are pasted into says that they are one.
    if ((reader.field === 'discount' || reader.field === 'tax') && bare && at !== from) {
      if (comes) continue
      if (reader.field === 'discount') reader = { ...reader, read: () => undefined }
    }
    plan.push({ at, reader })
    next = Math.max(next, readers.findIndex(({ field }) => field === reader.field) + 1)
  }
  // Words over columns of numbers: the head of the table came along. Over one column alone they may be a price that is still to come, and
  // without that row the next price would stand at the wrong article: there it takes the very name of the column. "USD 12" and "ca. 3" are no names.
  const over = plan.filter(({ at, reader }) => reader.field !== 'text' && reader.field !== 'unit' && rows[0]![at])
  const called = ({ at, reader }: (typeof plan)[number]): boolean => reader.title !== undefined && plain(rows[0]![at]!) === plain(reader.title)
  const guessed = names.size === 0 && rows.length > 1 && over.length > 0 && over.every(({ at, reader }) => !/\d/.test(rows[0]![at]!) && reader.read(rows[0]![at]!) === undefined)
    && (over.every(called) || (over.length > 1 && plan[0]!.reader.field === 'text' && Boolean(rows[0]![plan[0]!.at])))
  const headed = names.size > 0 || guessed
  // A gap between the head and what stands under it is no line.
  const body = headed ? table.slice(table.indexOf(rows[1]!)) : table
  return body.map((row, index) => {
    if (isEmpty(row)) return { patch: {}, wrong: {}, blank: true }
    const line: PastedLine = { patch: {}, wrong: {}, ...(guessed && index === 0 && { head: rows[0]!.filter(Boolean).join(', ') }), ...(left.length > 0 && index === 0 && { left: left.join(', ') }) }
    for (const { at, reader } of plan) {
      const cell = row[at] ?? ''
      if (cell === '') continue
      const read = reader.read(cell)
      if (read) Object.assign(line.patch, read)
      else line.wrong[reader.field] = cell
    }
    return line
  })
}
