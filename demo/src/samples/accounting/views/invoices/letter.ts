// The text of a reminder: one letter per customer, for all invoices of theirs that were chosen. Each
// invoice is spoken of as often as it was reminded: what fell due since is asked for, and not threatened
// with. And what an earlier letter said.
import { useI18n } from 'vue-i18n'
import { useWords } from '../../parts/words'
import { addDays, sum } from '../../rules/money'
import { invoiceTotals } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { today } from '../../state/books'
import { customerOf, openOf } from '../../state/derived'

export interface Letter { customer: string; name: string; invoices: Invoice[]; level: number; text: string; /** It goes out with the others. */ goes: boolean }

export function useLetters(): { lettersFor: (invoices: readonly Invoice[]) => Letter[]; letterOf: (invoice: Invoice, on: string) => string } {
  const { t } = useI18n()
  const { money, date, person } = useWords()

  function write(customer: string, invoices: Invoice[], on = today(), owed: (invoice: Invoice) => number = openOf): Letter {
    const say = (key: string, named: Record<string, string | number> = {}): string => t(`accounting.invoices.letter.${key}`, named)
    const name = customerOf(customer)?.name ?? ''
    const before = ({ reminders }: Invoice): string[] => (reminders ?? []).filter((day) => day < on)
    /** How often they were reminded, the most first, with the invoices each. */
    const times = [...new Set(invoices.map((invoice) => before(invoice).length))].sort((a, b) => b - a)
    const alike = (n: number): Invoice[] => invoices.filter((invoice) => before(invoice).length === n)
    const level = (times[0] ?? 0) + 1
    const threatened = invoices.filter((invoice) => before(invoice).length >= 2)
    const text = [
      say('greeting', { customer: name }),
      ...times.flatMap((n, index) => {
        const last = date(alike(n).flatMap(before).sort().at(-1) ?? on)
        return [
          index === 0 ? (n === 0 ? say('first') : n === 1 ? say('again', { date: last }) : say('last', { n })) : n === 0 ? say('alsoFirst') : say('alsoAgain', { date: last }),
          alike(n).map((invoice) => say('item', { number: invoice.no, due: date(invoice.due), amount: money(owed(invoice)) })).join('\n'),
        ]
      }),
      `${say('please', { amount: money(sum(invoices.map(owed))), until: date(addDays(on, 14)) })} ${threatened.length === 0 ? say('end') : threatened.length === invoices.length ? say('endLast') : say('endLastFor', { numbers: threatened.map(({ no }) => no).join(', ') })}`,
      `${say('sign')}\n${person('nele')}`,
    ].join('\n\n')
    return { customer, name, invoices, level, text, goes: true }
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
