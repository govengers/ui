// What the drawn papers have in common: amounts and dates the way the sender prints them, whatever
// language the application speaks, and the words of a bill in the two languages they come in.
import { addDays, lineSum, percentOf } from '../../rules/money'
import { rateOf } from '../../rules/posting'
import type { Bill, PaperLine } from '../../rules/types'
import { priceRise } from '../../state/documents'
import { letterheads, type Letterhead } from './letterheads'

export const amountIn = (lang: 'de' | 'en', cents: number): string => new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)
export const dayOf = (day: string): string => day.slice(0, 10).split('-').reverse().join('.')

const words = {
  de: {
    bill: 'Rechnung', no: 'Rechnung Nr.', date: 'Datum', customer: 'Kunde', delivered: 'Lieferung', what: 'Bezeichnung', qty: 'Menge', each: 'Einzelpreis', sum: 'EUR',
    net: 'Nettobetrag', vat: (rate: number) => `Umsatzsteuer ${rate} %`, total: 'Rechnungsbetrag', greeting: 'Guten Tag, Frau Ohlendiek,',
    pay: (day: string) => `Zahlbar bis ${day} ohne Abzug.`, payNow: 'Bitte überweisen Sie den Betrag auf das unten genannte Konto.',
    debit: (day: string) => `Der Betrag wird am ${day} von Ihrem Konto eingezogen.`, card: (day: string) => `Am ${day} mit Karte bezahlt.`,
    discount: (percent: number, day: string, amount: string) => `Bei Zahlung bis ${day} ${percent} % Skonto: ${amount} EUR.`,
    abroad: '', reverse: '',
  },
  en: {
    bill: 'Invoice', no: 'Invoice no.', date: 'Date', customer: 'Customer', delivered: 'Delivered', what: 'Description', qty: 'Quantity', each: 'Price', sum: 'EUR',
    net: 'Net', vat: (rate: number) => `VAT ${rate} %`, total: 'Total', greeting: '',
    pay: (day: string) => `Payable by ${day} without deduction.`, payNow: 'Please transfer the amount to the account below.',
    debit: (day: string) => `We collect the amount on ${day}.`, card: (day: string) => `Paid by card on ${day}.`,
    discount: (percent: number, day: string, amount: string) => `${percent} % discount if paid by ${day}: ${amount} EUR.`,
    abroad: 'Intra-Community supply, exempt from VAT. Buyer\'s VAT no. DE 000 000 000.', reverse: 'Reverse charge: the recipient accounts for the VAT.',
  },
}
const units: Record<'de' | 'en', Record<PaperLine['unit'], [one: string, more: string]>> = {
  de: { pack: ['Paket', 'Pakete'], tin: ['Dose', 'Dosen'], tonne: ['t', 't'], book: ['Stück', 'Stück'], seat: ['Platz', 'Plätze'], hour: ['Std.', 'Std.'], month: ['Monat', 'Monate'], trip: ['Fahrt', 'Fahrten'], flat: ['pauschal', 'pauschal'] },
  en: { pack: ['pack', 'packs'], tin: ['tin', 'tins'], tonne: ['t', 't'], book: ['copy', 'copies'], seat: ['seat', 'seats'], hour: ['h', 'h'], month: ['month', 'months'], trip: ['trip', 'trips'], flat: ['flat', 'flat'] },
}

export interface Printed {
  head: Letterhead
  words: (typeof words)['de']
  no: string
  date: string
  lines: { text: string; qty: string; each: string; sum: string; /** It cost less last time. */ dearer: boolean }[]
  net: string
  vat: string | undefined
  rate: number
  total: string
  discount: string | undefined
  /** When and how it is paid; `due` is the mark on it, missing when the paper names no day. */
  pay: { text: string; due: boolean }
  /** A sentence of the law on a bill without VAT. */
  law: string
  /** Stamped by whoever opened the mail and scanned it. */
  stamp: string | undefined
}

/** Whose letter it is, also when somebody has chosen another supplier for it. */
export const writerOf = (bill: Bill): string => String(bill.read?.supplier ?? bill.supplier)
/** What the paper says: a field somebody corrected in the books still reads there as it was printed. */
export function printed(bill: Bill): Printed {
  const head = letterheads[writerOf(bill)] ?? letterheads['packhof']!
  const { lang } = head
  const paper = { ...bill, ...bill.read } as Bill
  const say = words[lang]
  const gross = paper.net + paper.vat
  const dearer = priceRise(bill)?.lines ?? []
  const pay = bill.reading?.noDue ? say.payNow : bill.via === 'card' ? say.card(dayOf(paper.date)) : (bill.via === 'debit' ? say.debit : say.pay)(dayOf(paper.due))
  return {
    head, words: say as Printed['words'], no: paper.no, date: dayOf(paper.date),
    lines: bill.lines.map((line) => ({
      text: line.text, qty: line.unit === 'flat' ? units[lang].flat[0] : `${new Intl.NumberFormat(lang).format(line.qty)} ${units[lang][line.unit][line.qty === 1 ? 0 : 1]}`,
      each: line.unit === 'flat' ? '' : amountIn(lang, line.price), sum: amountIn(lang, lineSum(line)), dearer: dearer.includes(line),
    })),
    net: amountIn(lang, paper.net), vat: paper.vat === 0 ? undefined : amountIn(lang, paper.vat), rate: rateOf(paper.tax), total: amountIn(lang, gross),
    discount: bill.discount && say.discount(bill.discount.percent, dayOf(bill.discount.until), amountIn(lang, gross - percentOf(gross, bill.discount.percent))),
    pay: { text: pay, due: !bill.reading?.noDue },
    law: paper.tax === 'IGE' ? say.abroad : paper.tax === 'RC' ? say.reverse : '',
    stamp: bill.reading?.from === 'scan' ? dayOf(bill.reading.arrived) : undefined,
  }
}
/** Goods arrive before the bill is written. */
export const deliveredOn = (bill: Bill): string => dayOf(addDays(bill.read?.date === undefined ? bill.date : String(bill.read.date), -2))
