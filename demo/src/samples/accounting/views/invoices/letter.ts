// The text of a reminder: one letter per customer, for all invoices of theirs that were chosen. The tone
// follows the invoice that has been reminded most. And what an earlier letter said.
import { useI18n } from 'vue-i18n'
import { useWords } from '../../parts/words'
import { addDays, sum } from '../../rules/money'
import { invoiceTotals } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { today } from '../../state/books'
import { customerOf, openOf } from '../../state/derived'

export interface Letter { customer: string; name: string; invoices: Invoice[]; level: number; text: string }

export function useLetters(): { lettersFor: (invoices: readonly Invoice[]) => Letter[]; letterOf: (invoice: Invoice, on: string) => string } {
  const { t } = useI18n()
  const { money, date, person } = useWords()

  function write(customer: string, invoices: Invoice[], on = today(), owed: (invoice: Invoice) => number = openOf): Letter {
    const say = (key: string, named: Record<string, string | number> = {}): string => t(`accounting.invoices.letter.${key}`, named)
    const name = customerOf(customer)?.name ?? ''
    const before = invoices.map(({ reminders }) => (reminders ?? []).filter((day) => day < on))
    const level = Math.max(...before.map(({ length }) => length)) + 1
    const last = before.flat().sort().at(-1) ?? ''
    const text = [
      say('greeting', { customer: name }),
      level === 1 ? say('first') : level === 2 ? say('again', { date: date(last) }) : say('last', { n: level - 1 }),
      invoices.map((invoice) => say('item', { number: invoice.no, due: date(invoice.due), amount: money(owed(invoice)) })).join('\n'),
      `${say('please', { amount: money(sum(invoices.map(owed))), until: date(addDays(on, 14)) })} ${say(level > 2 ? 'endLast' : 'end')}`,
      `${say('sign')}\n${person('nele')}`,
    ].join('\n\n')
    return { customer, name, invoices, level, text }
  }
  return {
    /** The letters for these invoices, the customer who has been written to most often first. */
    lettersFor: (invoices) => [...new Set(invoices.map(({ customer }) => customer))]
      .map((customer) => write(customer, invoices.filter((invoice) => invoice.customer === customer)))
      .sort((a, b) => b.level - a.level),
    /** What went out that day. One that was not sent from here had the words of the house, for the whole amount. */
    letterOf: (invoice, on) => invoice.letters?.[on] ?? write(invoice.customer, [invoice], on, (all) => invoiceTotals(all).gross).text,
  }
}
