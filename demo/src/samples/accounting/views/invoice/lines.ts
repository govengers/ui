// The lines of an invoice as LineItems takes them, and back into the books; the units, the taxes, and what
// is offered while somebody writes: everything sold before, with the quantity and the price of last time.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LineOption, Line, Tax } from '../../../../../../ui/blocks/LineItems/LineItems.vue'
import { taxFor, type DraftLine } from '../../commands/invoices'
import { useWords } from '../../parts/words'
import { rateOf } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { customerOf, sold } from '../../state/derived'

export const toFields = (lines: Invoice['lines'], of: string): Line[] => lines.map(({ text, qty, unit, price, tax }, index) => ({ id: `${of}-${index}`, text, quantity: qty || null, unit, price: price || null, tax }))
export const toRow = ({ text, quantity, unit, price, tax }: Line): DraftLine => ({ text, qty: quantity ?? 0, unit: unit ?? 'pcs', price: price ?? 0, tax: (tax as DraftLine['tax'] | undefined) ?? 'U19' })

const usual = ['pcs', '100 pcs', '1,000 pcs', 'pads', 'hours', 'flat']

export function useLineChoices(invoice: () => Pick<Invoice, 'customer' | 'lines'>) {
  const { t } = useI18n()
  const { unit, quantity, date } = useWords()
  const abroad = computed(() => customerOf(invoice().customer)?.vatId !== undefined)
  return {
    /** A pack says so: 4 with "500 pcs" beside it would be read as 4,500. */
    units: computed(() => [...new Set([...usual, ...invoice().lines.map((line) => line.unit), ...sold.value.map(({ line }) => line.unit)])].map((value) => ({ value, label: /^\d/.test(value) ? `\u00D7 ${unit(value)}` : unit(value) }))),
    taxes: computed((): Tax[] => (abroad.value ? (['IGL'] as const) : (['U7', 'U19'] as const)).map((value) => ({ value, label: `${rateOf(value)} %`, rate: rateOf(value) }))),
    /** This customer's things first: they are asked for again. */
    items: computed((): LineOption[] => {
      const { customer } = invoice()
      const own = (id: string): boolean => id === customer
      return [...sold.value].sort((a, b) => Number(own(b.customer)) - Number(own(a.customer))).map(({ line, on, customer: buyer }) => ({
        value: line.text, label: line.text, unit: line.unit, price: line.price, tax: taxFor(customer, line.tax),
        note: t('accounting.invoice.soldBefore', { quantity: quantity(line), date: date(on), customer: own(buyer) ? '' : customerOf(buyer)?.name ?? '' }).replace(/, $/, ''),
      }))
    }),
    defaults: computed((): Partial<Line> => ({ unit: 'pcs', tax: abroad.value ? 'IGL' : 'U19' })),
  }
}
