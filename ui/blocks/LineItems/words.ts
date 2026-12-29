// words: a line as people say it, for where it is read and not filled in: a card, a printed page.
import { formatAmount } from '../../amount'
import { formatNumber } from '../../format'
import type { LineSettings } from './context'
import type { Line, LineField } from './lines'

type Say = (key: string, named?: Record<string, unknown>) => string

export interface LineWords {
  /** One cell, empty where nothing stands. */
  cell: (line: Line, field: LineField) => string
  /** "1,500 pcs at 1.84, less 5 %", or of a discount "3 % of 9,936.60". */
  how: (line: Line, above?: number) => string
}

export function wordsOf(settings: LineSettings, { t, locale, digits, least }: { t: Say; locale: string; /** Decimals of a price, and those that always stand there. */ digits: number; least: number }): LineWords {
  const number = (value: number): string => formatNumber(value, locale, { maximumFractionDigits: 3 })
  function cell(line: Line, field: LineField): string {
    switch (field) {
      case 'text': return line.text
      case 'quantity': return typeof line.quantity === 'number' ? number(line.quantity) : ''
      case 'unit': return settings.units?.find(({ value }) => value === line.unit)?.label ?? line.unit ?? ''
      case 'price': return typeof line.price === 'number' ? formatAmount(line.price, locale, digits, false, least) : ''
      case 'discount': return line.discount ? `${number(line.discount)}\u00a0%` : ''
      case 'tax': return settings.taxes?.find(({ value }) => value === line.tax)?.label ?? ''
    }
  }
  function how(line: Line, above = 0): string {
    if (line.kind === 'text') return ''
    if (line.kind === 'discount') return typeof line.discount === 'number' ? `${number(line.discount)}\u00a0% ${t('ui.lineOff', { amount: formatAmount(above, locale, least) })}` : ''
    const pieces = [cell(line, 'quantity'), settings.units ? cell(line, 'unit') : ''].filter(Boolean).join('\u00a0')
    const price = cell(line, 'price')
    const less = cell(line, 'discount')
    return [price === '' ? pieces : t('ui.lineAt', { quantity: pieces, price }), less && t('ui.lineLess', { discount: less })].filter(Boolean).join(', ')
  }
  return { cell, how }
}
