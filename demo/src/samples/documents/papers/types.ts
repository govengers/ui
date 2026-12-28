// What is printed on a page, as data. One source for four things: the page that is drawn (sheets/),
// the full-text search, the comparison of two versions and the mark that shows where a field was
// read. Whatever can be marked is a block with an id; blocks.ts lists them, the sheets carry the same
// ids as data-mark, and a test holds the two together.
import type { Cents, Day, Id } from '../model/types'

/** A run of text with its id. */
export interface Para {
  id: string
  text: string
}
export interface Fact extends Para {
  label: string
}
export interface Line extends Para {
  detail?: string
  quantity: number
  unit: string
  /** For one unit, net. */
  price: Cents
}
/** How the page came in: a scan lies a little askew, a photo shows the table it lies on. */
export type Wear = 'scan' | 'photo'
interface Page {
  from: Id
  wear?: Wear
}

/** Invoices and offers; every sender draws its own. */
export interface InvoiceSheet extends Page {
  kind: 'invoice'
  title: 'Invoice' | 'Offer'
  number: string
  date: Day
  facts: Fact[]
  subject: string
  intro: string
  lines: Line[]
  closing: Para[]
}
/** The bill of a utility: meters instead of lines. */
export interface EnergySheet extends Page {
  kind: 'energy'
  number: string
  date: Day
  period: string
  facts: Fact[]
  /** Hundredths of a cent for one kWh. */
  rate: number
  meters: { id: string; site: string; meter: string; before: number; after: number; estimated?: boolean }[]
  closing: Para[]
}
export interface DeliverySheet extends Page {
  kind: 'delivery'
  number: string
  date: Day
  facts: Fact[]
  goods: { id: string; text: string; article: string; quantity: string }[]
  hours: { id: string; day: Day; who: string; time: string; hours: number }[]
  remarks: Para[]
  signedBy: string
  signedOn: Day
}
export interface Clause {
  id: string
  number: string
  heading: string
  text: Para[]
}
export interface ContractSheet extends Page {
  kind: 'contract'
  title: Para
  subtitle: string
  /** Who with whom; on the first page. `from` is the one whose paper it is. */
  parties?: { id: 'from' | 'with'; role: string; name: string; address: string }[]
  clauses: Clause[]
  page: number
  pages: number
  version: string
  signatures?: { place: string; name: string; role: string; signed: boolean }[]
}
export interface LetterSheet extends Page {
  kind: 'letter'
  to: string[]
  date: Day
  facts: Fact[]
  subject: Para
  salutation: string
  body: Para[]
  /** A small table inside the letter; the last column is figures. */
  table?: { head: string[]; rows: { id: string; cells: string[] }[] }
  after?: Para[]
  closing: string
  signature: { name: string; role: string }
  enclosures?: string
}
export interface CertificateSheet extends Page {
  kind: 'certificate'
  number: string
  title: string
  facts: Fact[]
  tests: { id: string; what: string; required: string; found: string }[]
  findings: Para[]
  result: Para
  next: Fact
  /** The end of `next` the scanner hardly caught. */
  faint?: string
  inspected: Day
}
export interface LogSheet extends Page {
  kind: 'log'
  site: string
  month: string
  rooms: { name: string; target: string }[]
  /** Tenths of a degree, lowest and highest of the day for each room. */
  days: { id: string; day: number; values: [low: number, high: number][]; late?: boolean }[]
  remarks: Para[]
  signedBy: string
  signedOn: Day
}
export interface StatementSheet extends Page {
  kind: 'statement'
  number: string
  from: Id
  date: Day
  opening: Cents
  entries: { id: string; day: Day; text: string; amount: Cents }[]
}
export interface AccountsSheet extends Page {
  kind: 'accounts'
  year: number
  page: 1 | 2
  title: string
  groups: { name: string; rows: { id: string; label: string; value: Cents; before: Cents }[]; sum: string }[]
  note: Para
  signed?: { place: string; name: string; role: string }
}
export interface InstructionSheet extends Page {
  kind: 'instruction'
  number: string
  title: Para
  area: string
  version: string
  sections: { id: string; heading: string; sort: 'scope' | 'danger' | 'protect' | 'act' | 'aid' | 'after'; items: Para[] }[]
  phones: Fact[]
}
export interface SubstanceSheet extends Page {
  kind: 'substance'
  product: Para
  cas: string
  signal: 'Danger' | 'Warning' | 'none'
  hazards: Fact[]
  sections: { id: string; heading: string; text: string }[]
}
export interface PlanSheet extends Page {
  kind: 'plan'
  number: string
  title: Para
  date: Day
  facts: Fact[]
  /** Luminaires along the hall: rows across, lights in a row. */
  rows: number
  lights: number
}
export interface DestructionSheet extends Page {
  kind: 'destruction'
  number: string
  date: Day
  by: string
  page: number
  pages: number
  facts: Fact[]
  rows: { id: string; number: string; title: string; date: Day; rule: string }[]
  closing?: Para
}
export type Sheet = InvoiceSheet | EnergySheet | DeliverySheet | ContractSheet | LetterSheet | CertificateSheet | LogSheet | StatementSheet | AccountsSheet | InstructionSheet | SubstanceSheet | PlanSheet | DestructionSheet
