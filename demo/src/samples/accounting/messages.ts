// Every text of Strazze, one file per view in messages/. Below `accounting.*`.
import { bank } from './messages/bank'
import { billTexts } from './messages/bills'
import { customer } from './messages/customer'
import { entry } from './messages/entry'
import { frame } from './messages/frame'
import { invoice } from './messages/invoice'
import { invoices } from './messages/invoices'
import { payTexts } from './messages/pay'
import { reports } from './messages/reports'
import { storyTexts } from './messages/story'
import { vat } from './messages/vat'

export const messages = {
  en: { accounting: { ...frame.en, bank: bank.en, invoices: invoices.en, invoice: invoice.en, customer: customer.en, entry: entry.en, reports: reports.en, vat: vat.en, bills: billTexts.en, pay: payTexts.en, story: storyTexts.en } },
  de: { accounting: { ...frame.de, bank: bank.de, invoices: invoices.de, invoice: invoice.de, customer: customer.de, entry: entry.de, reports: reports.de, vat: vat.de, bills: billTexts.de, pay: payTexts.de, story: storyTexts.de } },
}
