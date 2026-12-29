// The lines of an invoice as LineItems takes them, and back into the books; the units, the taxes, and what
// is offered while somebody writes: everything sold before, with the quantity and the price of last time.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LineOption, Line, Tax } from '../../../../../../ui/blocks/LineItems/LineItems.vue'
import { taxedFor, type DraftLine } from '../../commands/invoices'
import { useWords } from '../../parts/words'
import { rateOf } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { customerOf, sold } from '../../state/derived'

/** LineItems hands back what else a line has. */
type OwnLine = Line & Pick<DraftLine, 'home'>
export const toFields = (lines: Invoice['lines'], of: string): OwnLine[] => lines.map(({ text, qty, unit, price, tax, home }, index) => ({ id: `${of}-${index}`, text, quantity: qty || null, unit, price: price || null, tax, ...(home ? { home } : {}) }))
export const toRow = ({ text, quantity, unit, price, tax, home }: OwnLine): DraftLine => ({ text, qty: quantity ?? 0, unit: unit ?? 'pcs', price: price ?? 0, tax: tax as DraftLine['tax'], ...(home ? { home } : {}) })

const usual = ['pcs', '100 pcs', '1,000 pcs', 'pads', 'hours', 'flat']

export function useLineChoices(invoice: () => Pick<Invoice, 'customer' | 'lines'>) {
  const { t } = useI18n()
  const { unit, quantity, date } = useWords()
  // An invoice is a new one with every key. What the rows are given is not, or all of them were drawn anew.
  const customer = computed(() => invoice().customer)
  const written = computed(() => [...new Set(invoice().lines.map((line) => line.unit))].sort().join('\n'))
  const abroad = computed(() => customerOf(customer.value)?.vatId !== undefined)
  return {
    /** A pack says so: 4 with "500 pcs" beside it would be read as 4,500. */
    units: computed(() => [...new Set([...usual, ...written.value.split('\n').filter(Boolean), ...sold.value.map(({ line }) => line.unit)])].map((value) => ({ value, label: /^\d/.test(value) ? `\u00D7 ${unit(value)}` : unit(value) }))),
    taxes: computed((): Tax[] => (abroad.value ? (['IGL'] as const) : (['U7', 'U19'] as const)).map((value) => ({ value, label: `${rateOf(value)} %`, rate: rateOf(value) }))),
    /** This customer's things first: they are asked for again. */
    items: computed((): LineOption[] => {
      const own = (id: string): boolean => id === customer.value
      return [...sold.value].sort((a, b) => Number(own(b.customer)) - Number(own(a.customer))).map(({ line, on, customer: buyer }) => ({
        value: line.text, label: line.text, unit: line.unit, price: line.price, tax: taxedFor(line, customer.value).tax,
        note: t('accounting.invoice.soldBefore', { quantity: quantity(line), date: date(on), customer: own(buyer) ? '' : customerOf(buyer)?.name ?? '' }).replace(/, $/, ''),
      }))
    }),
    defaults: computed((): Partial<Line> => ({ unit: 'pcs', tax: abroad.value ? 'IGL' : 'U19' })),
  }
}
