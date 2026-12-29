// A state has one icon, one tone and one word, wherever it shows. The normal case has no tone: a
// badge is for what somebody has to look at.
import type { IconName } from '../../../../ui/Icon/icons'
import type { BillState, InvoiceState } from './state/derived'

export type Tone = 'neutral' | 'success' | 'warning' | 'danger'
export interface Mark {
  icon: IconName
  tone: Tone
  /** The key of its word. */
  word: string
}
const mark = (icon: IconName, tone: Tone, word: string): Mark => ({ icon, tone, word: `accounting.state.${word}` })

export const invoiceMarks: Record<InvoiceState, Mark> = {
  draft: mark('pencil', 'neutral', 'invoice.draft'),
  open: mark('clock', 'neutral', 'invoice.open'),
  overdue: mark('circle-exclamation-point', 'danger', 'invoice.overdue'),
  paid: mark('check', 'neutral', 'invoice.paid'),
  cancelled: mark('ban', 'neutral', 'invoice.cancelled'),
  cancellation: mark('undo-2', 'neutral', 'invoice.cancellation'),
}
export const billMarks: Record<BillState, Mark> = {
  check: mark('eye', 'warning', 'bill.check'),
  returned: mark('reply', 'neutral', 'bill.returned'),
  approved: mark('wallet', 'neutral', 'bill.approved'),
  ordered: mark('send', 'neutral', 'bill.ordered'),
  paid: mark('check', 'neutral', 'bill.paid'),
  reversed: mark('undo-2', 'neutral', 'bill.reversed'),
}
export const periodMarks = {
  open: mark('circle-dashed', 'neutral', 'period.open'),
  filed: mark('lock', 'neutral', 'period.filed'),
} satisfies Record<string, Mark>

/** The areas of the application, in the navigation and wherever something leads there. */
export const areaIcons = { bank: 'landmark', invoices: 'receipt-text', bills: 'inbox', vat: 'percent', reports: 'chart-column' } as const satisfies Record<string, IconName>
