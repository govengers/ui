// The archive on its first morning: the sums on the pages, the counts of the folders, what waits.
import { describe, expect, test } from 'bun:test'
import { company } from '../model/people'
import { partners } from '../model/partners'
import { sheetsOf, textOf } from '../papers'
import { energyAmount, lineAmount, lineTotals, totals } from '../papers/print'
import type { AccountsSheet, EnergySheet, InvoiceSheet, StatementSheet } from '../papers/types'
import { openArchive } from '../testing'
import { grossOf } from './series'

const archive = openArchive()
const { documents, versions, routes } = archive.engine.store.tables
const invoice = (key: string): InvoiceSheet => sheetsOf(key)[0] as InvoiceSheet
const folder = (id: string): number | null => archive.read('folders').find((each) => each.id === id)!.count

test('nobody writes a note on a version before there is one', () => {
  const { notes } = archive.engine.store.tables
  const born = (note: (typeof notes)[number]): string => versions.find(({ document, number }) => document === note.document && number === note.version)!.at
  expect(notes.filter((note) => note.at < born(note))).toEqual([])
})

test('what the note of a version says is new is new in its text', () => {
  const changed = openArchive().read('document', { id: 'DOC-0988' }).versions.map(({ number, changes }) => [number, changes?.list.map(({ heading }) => heading)])
  expect(changed).toEqual([[7, ['When the alarm sounds', 'Technician on duty']], [6, ['When the alarm sounds']], [5, undefined]])
})

describe('the amounts on the pages', () => {
  test.each([
    ['overhaul', 1_046_620, 198_858, 1_245_478], ['overhaul-offer', 1_017_820, 193_386, 1_211_206], ['forklift:2027-01', 78_600, 14_934, 93_534], ['service:2026-11', 104_900, 19_931, 124_831], ['service:2018-05', 89_200, 16_948, 106_148],
    ['lighting', 1_250_000, 237_500, 1_487_500], ['inspection-invoice', 60_000, 11_400, 71_400],
  ])('%s: %i and %i are %i', (key, net, vat, gross) => {
    expect(lineTotals(invoice(key).lines)).toEqual({ net, vat, gross })
  })
  test('the evaporator is offered for 38,640.00 net', () => expect(lineTotals(invoice('evaporator').lines).net).toBe(3_864_000))
  test('the electricity of two months follows from the meters', () => {
    const bill = (key: string) => sheetsOf(key)[0] as EnergySheet
    const amounts = (key: string): number[] => bill(key).meters.map((meter) => energyAmount(meter, bill(key).rate))
    expect(amounts('energy:2026-12')).toEqual([1_689_848, 1_125_801, 701_688])
    expect(totals(3_517_337)).toEqual({ net: 3_517_337, vat: 668_294, gross: 4_185_631 })
    expect(grossOf('energy:2026-11')).toBe(3_941_280)
    // One month begins where the last one ended.
    expect(bill('energy:2026-12').meters.map(({ before }) => before)).toEqual(bill('energy:2026-11').meters.map(({ after }) => after))
  })
  test('the hours on the service report are the hours on the invoice', () => {
    const [bill, report] = sheetsOf('overhaul')
    const labour = (bill as InvoiceSheet).lines.find(({ id }) => id === 'line-4')!
    expect(report?.kind === 'delivery' && report.hours.reduce((sum, { hours }) => sum + hours, 0)).toBe(labour.quantity)
    expect(lineAmount(labour) - lineAmount(invoice('overhaul-offer').lines.find(({ id }) => id === 'line-4')!)).toBe(28_800)
  })
  test('both sides of the annual accounts are equal, in every year, and last year is last year', () => {
    for (let year = 2015; year <= 2025; year++) {
      const [balance] = sheetsOf(`accounts:${year}`) as AccountsSheet[]
      const [assets, debts] = balance!.groups.map(({ rows }) => rows.reduce((sum, { value }) => sum + value, 0))
      expect(assets).toBe(debts!)
      if (year > 2015) expect(balance!.groups[0]!.rows.map(({ before }) => before)).toEqual((sheetsOf(`accounts:${year - 1}`)[0] as AccountsSheet).groups[0]!.rows.map(({ value }) => value))
    }
  })
  test('a bank statement begins with the balance of the one before and never falls below zero', () => {
    let balance: number | undefined
    for (const { paper } of versions.filter(({ paper }) => paper?.startsWith('statement:')).sort((one, other) => one.paper!.localeCompare(other.paper!))) {
      const sheet = sheetsOf(paper!)[0] as StatementSheet
      if (balance !== undefined) expect(sheet.opening).toBe(balance)
      balance = sheet.entries.reduce((sum, { amount }) => sum + amount, sheet.opening)
      expect(balance).toBeGreaterThan(0)
    }
  })
  test('every bank account has valid check digits', () => {
    for (const { bank } of [...partners, company]) {
      if (bank === undefined) continue
      const digits = bank.iban.replaceAll(' ', '')
      expect(digits).toMatch(/^DE\d{20}$/)
      expect(BigInt(`${digits.slice(4)}1314${digits.slice(2, 4)}`) % 97n).toBe(1n)
    }
  })
})

describe('the archive', () => {
  test('676 filed, 5 on the desk to file, 2 in the trash', () => {
    expect(documents.filter(({ trashedAt }) => trashedAt !== null)).toHaveLength(2)
    expect(documents.filter(({ trashedAt, folder }) => trashedAt === null && folder !== null)).toHaveLength(676)
    expect(documents.filter(({ trashedAt, folder }) => trashedAt === null && folder === null)).toHaveLength(5)
    expect(new Set(documents.map(({ id }) => id)).size).toBe(documents.length)
  })
  test.each([
    ['contracts', 19], ['leases', 3], ['contracts-suppliers', 6], ['contracts-customers', 7], ['offers', 3], ['finance', 435], ['invoices', 316], ['bank', 108], ['accounts', 11], ['letters', 83], ['sites', 120], ['safety', 14], ['data-sheets', 9], ['instructions', 5], ['insurance', 4], ['destruction', 1],
    ['invoices-2018', 24], ['invoices-2019', 36], ['invoices-2026', 35], ['invoices-2027', 5], ['letters-2020', 18], ['letters-2026', 9], ['nordhafen', 40], ['ostertor', 40], ['brueckenfeld', 40],
  ])('folder %s holds %i', (id, count) => expect(folder(id)).toBe(count))
  test('the folder of the management is closed, and its count is not told', () => expect(archive.read('folders').find(({ id }) => id === 'management')).toMatchObject({ locked: true, count: null }))
  test('numbers go up with the days the documents came in', () => {
    const sorted = [...documents].sort((one, other) => one.id.localeCompare(other.id)).map(({ arrivedAt }) => arrivedAt)
    expect(sorted).toEqual([...sorted].sort())
  })
})

describe('every page', () => {
  test('has each of its blocks once, and no field points at a place that is not there', () => {
    for (const { paper } of versions) {
      const ids = textOf(paper!).map(({ id }) => id)
      expect([paper, ids.length]).toEqual([paper, new Set(ids).size])
    }
    for (const { fields, id, version } of documents) {
      const blocks = textOf(versions.find((each) => each.id === `${id}/${version}`)!.paper!)
      for (const { anchor, key } of fields) if (anchor !== null) expect([id, key, blocks.some((block) => block.id === anchor)]).toEqual([id, key, true])
    }
  })
  test('is free of placeholders and dashes nobody types', () => {
    const all = versions.flatMap(({ paper }) => textOf(paper!).map(({ text }) => text)).join('\n')
    expect(all).not.toMatch(/\u2014|[Ll]orem|undefined|\bNaN\b|\[object|John Doe|Acme/)
  })
})

test('nine open approvals: four wait for Ines, three for Marta, one for Henrik, one for Jonas', () => {
  const open = archive.engine.context.rows('routes').filter(({ state }) => state === 'open' || state === 'sentBack')
  expect(open).toHaveLength(9)
  const count: Record<string, number> = {}
  for (const { waiting } of open) for (const { id } of waiting) count[id] = (count[id] ?? 0) + 1
  expect(count).toEqual({ ines: 4, marta: 3, henrik: 1, jonas: 1 })
  expect(open.filter(({ overdue }) => overdue).map(({ title, from }) => `${title}, ${from}`)).toEqual(['Storage agreement 2027, Delwick'])
  expect(routes.filter(({ finishedAt }) => finishedAt !== null && finishedAt >= new Date('2027-01-01T00:00').toISOString())).toHaveLength(6)
  expect(open.filter(({ askedBy }) => askedBy === 'ines')).toHaveLength(2)
})
