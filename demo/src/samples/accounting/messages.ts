// Every text of Strazze, one file per view in messages/. Below `accounting.*`.
import { bank } from './messages/bank'
import { frame } from './messages/frame'
import { invoices } from './messages/invoices'

export const messages = {
  en: { accounting: { ...frame.en, bank: bank.en, invoices: invoices.en } },
  de: { accounting: { ...frame.de, bank: bank.de, invoices: invoices.de } },
}
