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

/** A line of the house: what it is about, which keeps it through every change, and the paragraph it stands in. */
export interface HouseLine { of: string; in: number; text: string }
export interface Letter { customer: string; name: string; invoices: Invoice[]; level: number; /** What they come to. */ owed: number; /** The words of the house, and what stands in the field. */ own: readonly HouseLine[]; text: string; /** Numbers and amounts it once had and that are no longer true. */ gone: readonly string[]; /** It goes out with the others. */ goes: boolean }

/** As it stands in the field. */
export const written = (lines: readonly HouseLine[]): string => lines.map((line, index) => `${index === 0 ? '' : line.in === lines[index - 1]!.in ? '\n' : '\n\n'}${line.text}`).join('')

/** Somebody's own words with the lines of the house brought up to date: one that is about something else now says that, one whose invoice has left goes, and one that comes stands after the line it follows. */
export function carried(text: string, was: readonly HouseLine[], now: readonly HouseLine[]): string {
  const lines: string[] = []
  let went = false
  for (const line of text.split('\n')) {
    const before = was.find((each) => each.text === line)
    const after = before && now.find((each) => each.of === before.of)
    if (before && !after) went = true
    // Around a line that went there stood two empty ones: one stays.
    else if (!went || line !== '' || lines.at(-1) !== '') {
      lines.push(after?.text ?? line)
      went = false
    }
  }
  now.forEach((line, index) => {
    const follows = now[index - 1]
    const at = follows ? lines.indexOf(follows.text) : -1
    if (at >= 0 && !was.some((each) => each.of === line.of)) lines.splice(at + 1, 0, ...(follows!.in === line.in ? [] : ['']), line.text)
  })
  return lines.join('\n')
}

/** The invoices and amounts a text names; a date is neither. */
const facts = (text: string): string[] => text.match(/\p{Lu}+-\d{4}-\d+|\d[\d.,]*[.,]\d\d(?!\d|\.\d)/gu) ?? []
/** What the letter said before and must not say any more. */
export const outdated = (letter: Pick<Letter, 'own' | 'gone'>, now: readonly HouseLine[]): string[] => [...new Set([...letter.gone, ...facts(written(letter.own))])].filter((each) => !facts(written(now)).includes(each))
/** What of that still stands in it. */
export const staleIn = ({ text, gone }: Pick<Letter, 'text' | 'gone'>): string[] => gone.filter((each) => facts(text).includes(each))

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
    const paragraphs: [of: string, text: string][][] = [
      [['greeting', say('greeting', { customer: name })]],
      ...times.flatMap((n, index): [string, string][][] => {
        const last = date(alike(n).flatMap(before).sort().at(-1) ?? on)
        return [
          [[`reminded ${n}`, index === 0 ? (n === 0 ? say('first') : n === 1 ? say('again', { date: last }) : say('last', { n })) : n === 0 ? say('alsoFirst') : say('alsoAgain', { date: last })]],
          alike(n).map((invoice) => [invoice.no, say('item', { number: invoice.no, due: date(invoice.due), amount: money(owed(invoice)) })]),
        ]
      }),
      [['please', `${say('please', { amount: money(sum(invoices.map(owed))), until: date(addDays(on, 14)) })} ${threatened.length === 0 ? say('end') : threatened.length === invoices.length ? say('endLast') : say('endLastFor', { numbers: threatened.map(({ no }) => no).join(', ') })}`]],
      [['sign', say('sign')], ['name', person('nele')]],
    ]
    const own = paragraphs.flatMap((lines, index) => lines.map(([of, text]) => ({ of, in: index, text })))
    return { customer, name, invoices, level, owed: sum(invoices.map(owed)), own, text: written(own), gone: [], goes: true }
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
