// The text of a reminder: one letter per customer, for all invoices of theirs that were chosen. The tone
// follows the invoice that has been reminded most.
import { useI18n } from 'vue-i18n'
import { useWords } from '../../parts/words'
import { addDays, sum } from '../../rules/money'
import type { Invoice } from '../../rules/types'
import { today } from '../../state/books'
import { customerOf, openOf } from '../../state/derived'

export interface Letter { customer: string; name: string; invoices: Invoice[]; level: number; text: string }

export function useLetters() {
  const { t } = useI18n()
  const { money, date, person } = useWords()

  function write(customer: string, invoices: Invoice[]): Letter {
    const say = (key: string, named: Record<string, string | number> = {}): string => t(`accounting.invoices.letter.${key}`, named)
    const name = customerOf(customer)?.name ?? ''
    const level = Math.max(...invoices.map(({ reminders }) => reminders?.length ?? 0)) + 1
    const last = invoices.flatMap(({ reminders }) => reminders ?? []).sort().at(-1) ?? ''
    const text = [
      say('greeting', { customer: name }),
      level === 1 ? say('first') : level === 2 ? say('again', { date: date(last) }) : say('last', { n: level }),
      invoices.map((invoice) => say('item', { number: invoice.no, due: date(invoice.due), amount: money(openOf(invoice)) })).join('\n'),
      `${say('please', { amount: money(sum(invoices.map(openOf))), until: date(addDays(today(), 14)) })} ${say(level > 2 ? 'endLast' : 'end')}`,
      `${say('sign')}\n${person('nele')}`,
    ].join('\n\n')
    return { customer, name, invoices, level, text }
  }
  /** The letters for these invoices, the customer who has been written to most often first. */
  return (invoices: readonly Invoice[]): Letter[] => [...new Set(invoices.map(({ customer }) => customer))]
    .map((customer) => write(customer, invoices.filter((invoice) => invoice.customer === customer)))
    .sort((a, b) => b.level - a.level)
}
