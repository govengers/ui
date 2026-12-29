// The rows of the form on screen: its lines with what is booked on them, the entries behind each, what
// the rounding to whole euros takes, and the sum over the input tax. After a correction the same lines
// stand with what the tax office has beside what is so now.
import type { Entry } from '../../rules/types'
import { sum } from '../../rules/money'
import { boxesOf, entriesBehind, isBlank, wholeForm, type Figures, type FormLine } from '../../rules/vat'

export interface FormRow {
  id: string
  kind: 'line' | 'sum' | 'entry' | 'rounded'
  /** What names the row, for the ear and for a phone. */
  name: string
  /** The number of the line on the form. */
  line?: string
  boxes?: { base?: string | undefined; tax?: string | undefined }
  base?: number | undefined
  tax?: number | undefined
  /** What stood here when the visitor was last on this page. */
  before?: { base?: number | undefined; tax?: number | undefined }
  /** What was sent, and what it is now: the tax, or the base where a line has none. */
  sent?: number | undefined
  now?: number | undefined
  /** The number printed at that amount. The tax on a base has none where the rate is fixed. */
  box?: string | undefined
  /** What was sent is a base, in whole euros: this line has no tax. */
  whole?: boolean
  /** The base beside a tax, where it is another one now. */
  bases?: { box?: string | undefined; sent: number; now: number } | undefined
  entry?: Entry
  children?: FormRow[] | undefined
}
export interface FormWords { line: (line: FormLine) => string; entry: (entry: Entry) => string; sum: string; rounded: string }

const at = (figures: Figures, key: string | undefined): number | undefined => (key === undefined ? undefined : figures[key] ?? 0)

export function formRows({ entries, month, figures, since, sent, blank, words }: {
  entries: readonly Entry[]; month: string; figures: Figures; since: Figures; sent?: Figures | undefined
  /** With the lines nothing is booked on. */
  blank: boolean
  words: FormWords
}): FormRow[] {
  const inside = (line: FormLine): FormRow[] | undefined => {
    const behind = entriesBehind(entries, month, line)
    // The totals of the previous software have no entries: a line of them does not open.
    if (behind.every(({ entry }) => entry.total)) return undefined
    const rows = behind.map(({ entry, base, tax }): FormRow => ({ id: `${line.line}:${entry.id}`, kind: 'entry', name: words.entry(entry), entry, base, ...(line.tax ? { tax } : {}) }))
    // What the sum of the entries is away from the form: the cents the form does not take, and their tax.
    const base = line.base ? figures[line.base]! - sum(behind.map((row) => row.base)) : 0
    const tax = line.tax ? figures[line.tax]! - sum(behind.map((row) => row.tax)) : 0
    return base === 0 && tax === 0 ? rows : [...rows, { id: `${line.line}:rounded`, kind: 'rounded', name: words.rounded, base, ...(line.tax ? { tax } : {}) }]
  }
  const rows = wholeForm.filter((line) => blank || !isBlank(line, figures) || (sent !== undefined && !isBlank(line, sent))).map((line): FormRow => {
    const main = line.tax ?? line.base
    const boxes = boxesOf(line)
    const [was, is] = [at(sent ?? {}, line.base), at(figures, line.base)]
    return {
      id: line.line, kind: 'line', name: words.line(line), line: line.line, boxes, base: at(figures, line.base), tax: at(figures, line.tax),
      before: { base: at(since, line.base), tax: at(since, line.tax) }, ...(sent ? { sent: at(sent, main), now: at(figures, main), box: line.tax ? boxes.tax : boxes.base, whole: !line.tax, ...(line.tax && was !== is ? { bases: { box: boxes.base, sent: was ?? 0, now: is ?? 0 } } : {}) } : {}), children: inside(line),
    }
  })
  const total: FormRow = { id: '37', kind: 'sum', name: words.sum, line: '37', tax: figures['37'], before: { tax: since['37'] }, ...(sent ? { sent: sent['37'], now: figures['37'] } : {}) }
  const place = rows.findIndex(({ line }) => Number(line) > 37)
  return rows.length === 0 ? [] : [...rows.slice(0, place < 0 ? rows.length : place), total, ...(place < 0 ? [] : rows.slice(place))]
}
