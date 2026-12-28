// The text of a page, block by block, in reading order: for the search, the comparison, the text
// view and whoever cannot see the drawing. The id is the data-mark of the same place on the page.
import { energyAmount, lineAmount, lineTotals, printDay, printMoney, printNumber, printShortDay, printTenths, totals, vatRate } from './print'
import type { Para, Sheet } from './types'

export interface Block extends Para {
  heading?: true
  /** A name and its value: "Technician on duty +49 4931 80447-99" begins with it. */
  label?: string
}
const fact = ({ id, label, text }: { id: string; label: string; text: string }): Block => ({ id, label, text: `${label} ${text}` })
const sums = ({ net, vat, gross }: { net: number; vat: number; gross: number }): Block[] => [
  { id: 'net', text: `Net ${printMoney(net)}` },
  { id: 'vat', text: `VAT ${vatRate}% ${printMoney(vat)}` },
  { id: 'total', text: `Total EUR ${printMoney(gross)}` },
]

export function blocksOf(sheet: Sheet): Block[] {
  switch (sheet.kind) {
    case 'invoice':
      return [
        { id: 'title', text: `${sheet.title} ${sheet.number}`, heading: true },
        { id: 'date', text: printDay(sheet.date) },
        ...sheet.facts.map(fact),
        { id: 'subject', text: sheet.subject, heading: true },
        { id: 'intro', text: sheet.intro },
        ...sheet.lines.map((line) => ({ id: line.id, text: [line.text, line.detail, `${printNumber(line.quantity)} ${line.unit}`, printMoney(line.price), printMoney(lineAmount(line))].filter(Boolean).join(' ') })),
        ...sums(lineTotals(sheet.lines)),
        ...sheet.closing,
      ]
    case 'energy':
      return [
        { id: 'title', text: `Invoice ${sheet.number}`, heading: true },
        { id: 'date', text: printDay(sheet.date) },
        { id: 'period', text: `Electricity ${sheet.period}` },
        ...sheet.facts.map(fact),
        ...sheet.meters.map((meter) => ({ id: meter.id, text: `${meter.site} ${meter.meter} ${printNumber(meter.before)} ${printNumber(meter.after)}${meter.estimated ? ' estimated' : ''} ${printNumber(meter.after - meter.before)} ${printMoney(energyAmount(meter, sheet.rate))}` })),
        ...sums(totals(sheet.meters.reduce((sum, meter) => sum + energyAmount(meter, sheet.rate), 0))),
        ...sheet.closing,
      ]
    case 'delivery':
      return [
        { id: 'report-title', text: `Delivery note and service report ${sheet.number}`, heading: true },
        ...sheet.facts.map(fact),
        ...sheet.goods.map(({ id, text, article, quantity }) => ({ id, text: `${article} ${text} ${quantity}` })),
        ...sheet.hours.map(({ id, day, who, time, hours }) => ({ id, text: `${printShortDay(day)} ${who} ${time} ${hours} h` })),
        ...sheet.remarks,
        { id: 'report-signed', text: `${sheet.signedBy}, ${printShortDay(sheet.signedOn)}` },
      ]
    case 'contract':
      return [
        ...(sheet.page === 1 ? [{ ...sheet.title, heading: true as const }] : []),
        ...(sheet.parties?.map(({ id, name, address, role }) => ({ id, text: `${name}, ${address}, in the following: ${role}` })) ?? []),
        ...sheet.clauses.flatMap(({ id, number, heading, text }): Block[] => [{ id, text: `${number} ${heading}`, heading: true }, ...text]),
      ]
    case 'letter':
      return [
        { id: 'date', text: printDay(sheet.date) },
        ...sheet.facts.map(fact),
        { ...sheet.subject, heading: true },
        ...sheet.body,
        ...(sheet.table?.rows.map(({ id, cells }) => ({ id, text: cells.join(' ') })) ?? []),
        ...(sheet.after ?? []),
        { id: 'signature', text: `${sheet.signature.name}, ${sheet.signature.role}` },
      ]
    case 'certificate':
      return [
        { id: 'title', text: `${sheet.title} ${sheet.number}`, heading: true },
        ...sheet.facts.map(fact),
        ...sheet.tests.map(({ id, what, required, found }) => ({ id, text: `${what} ${required} ${found}` })),
        ...sheet.findings,
        sheet.result,
        fact(sheet.next),
        { id: 'inspected', text: `Inspected on ${printDay(sheet.inspected)}` },
      ]
    case 'log':
      return [
        { id: 'title', text: `Temperature log ${sheet.site} ${sheet.month}`, heading: true },
        ...sheet.days.map(({ id, day, values }) => ({ id, text: `${day} ${values.map(([low, high]) => `${printTenths(low)} ${printTenths(high)}`).join(' ')}` })),
        ...sheet.remarks,
        { id: 'signed', text: `${sheet.signedBy}, ${printShortDay(sheet.signedOn)}` },
      ]
    case 'statement':
      return [
        { id: 'title', text: `Statement ${sheet.number}`, heading: true },
        { id: 'opening', text: `Balance brought forward ${printMoney(sheet.opening)}` },
        ...sheet.entries.map(({ id, day, text, amount }) => ({ id, text: `${printShortDay(day)} ${text} ${printMoney(amount)}` })),
        { id: 'closing', text: `Balance on ${printDay(sheet.date)} ${printMoney(sheet.entries.reduce((sum, { amount }) => sum + amount, sheet.opening))}` },
      ]
    case 'accounts':
      return [
        { id: `title-${sheet.page}`, text: sheet.title, heading: true },
        ...sheet.groups.flatMap(({ rows }) => rows.map(({ id, label, value, before }) => ({ id, text: `${label} ${printMoney(value)} ${printMoney(before)}` }))),
        sheet.note,
        ...(sheet.signed ? [{ id: 'from', text: `${sheet.signed.name}, ${sheet.signed.role}` }] : []),
      ]
    case 'instruction':
      return [
        { ...sheet.title, heading: true },
        ...sheet.sections.flatMap(({ id, heading, items }): Block[] => [{ id, text: heading, heading: true }, ...items]),
        ...sheet.phones.map(fact),
      ]
    case 'substance':
      return [
        { ...sheet.product, heading: true },
        ...sheet.hazards.map(fact),
        ...sheet.sections.flatMap(({ id, heading, text }): Block[] => [{ id: `${id}.0`, text: heading, heading: true }, { id, text }]),
      ]
    case 'plan':
      return [{ ...sheet.title, heading: true }, ...sheet.facts.map(fact)]
    case 'destruction':
      return [
        ...(sheet.page === 1 ? [{ id: 'title', text: `Record of destruction ${sheet.number}`, heading: true as const }] : []),
        ...sheet.facts.map(fact),
        ...sheet.rows.map(({ id, number, title, date, rule }) => ({ id, text: `${number} ${title} ${printShortDay(date)} ${rule}` })),
        ...(sheet.closing ? [sheet.closing] : []),
      ]
  }
}
