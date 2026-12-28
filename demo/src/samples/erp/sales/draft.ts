// What stands in the form of an order that is still being written, and how it goes to the server: days
// for dates, cents for prices. Pure, so that a saved draft and the form can be compared.
import { dayOf, type Day } from '../../../../../ui/dates'
import type { Line } from '../../../../../ui/blocks/LineItems/lines'
import type { SalesRow } from '../world/rows'

export interface DraftContent { customer: string | null; wanted: Day | null; lines: Line[] }
export interface DraftBody { customer: string; wanted: string | null; lines: { item: string; quantity: number; price: number }[] }

export const blank = (): DraftContent => ({ customer: null, wanted: null, lines: [] })
/** The form of a saved draft; `again`: the same order once more, for a new date. */
export function contentOf({ customer, wanted, lines }: SalesRow, again = false): DraftContent {
  return {
    customer, wanted: again || wanted === null ? null : dayOf(new Date(wanted)),
    lines: lines.map((line, index) => ({ id: `${index} ${line.item}`, item: line.item, text: line.name, quantity: line.quantity, price: Math.round(line.price * 100) })),
  }
}

/** A line counts once it says what and how many. */
const whole = (lines: readonly Line[]) => lines.flatMap(({ item, quantity, price }) => (typeof item === 'string' && quantity ? [{ item, quantity, price: (price ?? 0) / 100 }] : []))
export const dateFor = (day: Day): string => new Date(`${day}T12:00`).toISOString()
export function bodyOf({ customer, wanted, lines }: DraftContent): DraftBody {
  return { customer: customer ?? '', wanted: wanted === null ? null : dateFor(wanted), lines: whole(lines) }
}
export const sameDraft = (one: DraftContent, other: DraftContent): boolean => JSON.stringify(bodyOf(one)) === JSON.stringify(bodyOf(other))

/** What the plan is asked: `WB-2000:6,PS-6:6`, and until when. */
export function askOf({ wanted, lines }: DraftContent): { lines: string; wanted: string } {
  return { lines: whole(lines).map((line) => `${line.item}:${line.quantity}`).join(','), wanted: wanted === null ? '' : dateFor(wanted) }
}
