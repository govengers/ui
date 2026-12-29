// The protocol of a return that was sent, as a text to keep: every line that holds an amount, with the
// numbers the form prints.
import { useI18n } from 'vue-i18n'
import { downloadText } from '../../parts/csv'
import { useWords } from '../../parts/words'
import type { SentReturn } from '../../rules/types'
import { boxesOf, isBlank, wholeForm } from '../../rules/vat'
import { company } from '../../seed'

/** The previous software sent it, and its number stayed there. */
export const isImported = (ticket: string): boolean => ticket.startsWith('import')

export function useProtocol() {
  const { t } = useI18n()
  const { money, date, time, monthYear } = useWords()
  const say = (key: string, named: Record<string, string> = {}): string => t(`accounting.vat.protocol.${key}`, named)

  /** `corrects` counts the returns of the month before this one: each has a file of its own. */
  return (month: string, { figures, filedAt, ticket }: SentReturn, corrects = 0): void => {
    const head = [
      [say('company'), company.name], [say('taxNo'), company.taxNo], [say('period'), monthYear(month)], ...(corrects ? [[say('kind'), say('corrected')]] : []),
      [say('sent'), [date(filedAt), time(filedAt)].filter(Boolean).join(', ')], [say('ticket'), isImported(ticket) ? t('accounting.vat.receipt.imported') : ticket],
    ]
    const amount = (key: string | undefined): string => (key === undefined || !figures[key] ? '' : money(figures[key]))
    const rows = wholeForm.filter((line) => !isBlank(line, figures)).map((line) => {
      const { base, tax } = boxesOf(line)
      return [line.line, t(`accounting.vat.name.${line.name}`), base ?? '', amount(line.base), tax ?? '', amount(line.tax)]
    })
    const sums = [['37', t('accounting.vat.sum'), '', '', '', money(figures['37'] ?? 0)], ['50', t(`accounting.vat.lead.${(figures['83'] ?? 0) < 0 ? 'back' : 'pay'}`), '', '', '83', money(figures['83'] ?? 0)]]
    const table = [[say('line'), '', say('field'), say('base'), say('field'), say('tax')], ...[...rows, ...sums].sort((a, b) => Number(a[0]) - Number(b[0]))]
    const widths = table[0]!.map((_, column) => Math.max(...table.map((row) => row[column]!.length)))
    const text = [
      say('title'), '', ...head.map(([name, value]) => `${name!.padEnd(16)} ${value}`), '',
      // Amounts stand under each other at their end, everything else at its start.
      ...table.map((row) => row.map((cell, column) => (column === 3 || column === 5 ? cell.padStart(widths[column]!) : cell.padEnd(widths[column]!))).join('  ').trimEnd()), '', say('demo'), '',
    ].join('\n')
    downloadText(say(corrects ? 'fileCorrected' : 'file', { month, n: String(corrects) }), text, 'text/plain')
  }
}
