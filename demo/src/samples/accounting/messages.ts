// Every text of Strazze, one file per view in messages/. Below `accounting.*`.
import { bank } from './messages/bank'
import { entry } from './messages/entry'
import { frame } from './messages/frame'
import { invoice } from './messages/invoice'
import { invoices } from './messages/invoices'
import { vat } from './messages/vat'

export const messages = {
  en: { accounting: { ...frame.en, bank: bank.en, invoices: invoices.en, invoice: invoice.en, entry: entry.en, vat: vat.en } },
  de: { accounting: { ...frame.de, bank: bank.de, invoices: invoices.de, invoice: invoice.de, entry: entry.de, vat: vat.de } },
}
