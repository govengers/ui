// What stands in the form of an order that is still being written, and how it goes to the server: days
// for dates, cents for prices. Pure, so that a saved draft and the form can be compared.
import { dayOf, type Day } from '../../../../../ui/dates'
import type { Line } from '../../../../../ui/blocks/LineItems/lines'
import { ordered } from '../rules/promise'
import { sum } from '../rules/plan'
import type { SalesRow } from '../world/rows'

export interface DraftContent { customer: string | null; /** The customer's own number for it. */ reference: string; wanted: Day | null; lines: Line[] }
export interface DraftBody { customer: string; reference: string; wanted: string | null; lines: { item: string; quantity: number; price: number }[] }

/** What one order can have of an item: more is talked over with production first. */
export const most = 240
/** An item is chosen, and how many of it is missing or cannot be. */
export const isOpen = ({ item, quantity }: Line): boolean => typeof item === 'string' && !(Number.isInteger(quantity) && quantity! > 0 && quantity! <= most)

/** An item without a price: nothing is given away by accident, 0 has to be written. */
export const isUnpriced = ({ item, price }: Line): boolean => typeof item === 'string' && typeof price !== 'number'

export const blank = (): DraftContent => ({ customer: null, reference: '', wanted: null, lines: [] })
/** The form of a saved draft; `again`: the same order once more, for a new date, and what left with two trucks is one line. */
export function contentOf({ customer, reference, wanted, lines }: SalesRow, again = false): DraftContent {
  return {
    customer, reference: again ? '' : reference ?? '', wanted: again || wanted === null ? null : dayOf(new Date(wanted)),
    lines: (again ? ordered(lines.map((line) => ({ ...line, promised: null }))).map((same) => ({ ...same[0], quantity: sum(same, (line) => line.quantity) })) : lines).map((line, index) => ({ id: `${index} ${line.item}`, item: line.item, text: line.name, quantity: line.quantity, price: Math.round(line.price * 100) })),
  }
}

/** A line counts once it says what and how many. */
const whole = (lines: readonly Line[]) => lines.flatMap(({ item, quantity, price }) => (typeof item === 'string' && quantity ? [{ item, quantity, price: (price ?? 0) / 100 }] : []))
export const dateFor = (day: Day): string => new Date(`${day}T12:00`).toISOString()
export function bodyOf({ customer, reference, wanted, lines }: DraftContent): DraftBody {
  return { customer: customer ?? '', reference: reference.trim(), wanted: wanted === null ? null : dateFor(wanted), lines: whole(lines) }
}
export const sameDraft = (one: DraftContent, other: DraftContent): boolean => JSON.stringify(bodyOf(one)) === JSON.stringify(bodyOf(other))

/** What the plan is asked: `WB-2000:6,PS-6:6`, and until when. A date for a part of the lines is none: then it is asked nothing. */
export function askOf({ wanted, lines }: DraftContent): { lines: string; wanted: string } {
  return { lines: (lines.some(isOpen) ? [] : whole(lines)).map((line) => `${line.item}:${line.quantity}`).join(','), wanted: wanted === null ? '' : dateFor(wanted) }
}
