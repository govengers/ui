// How a purchase order stands, in one or two sentences: when it comes, and who has to wait because of
// it; or, before it went out, what a yes would change. The first line of its page, of the look beside
// the list and of its approval.
import type { Purchase } from '../world/incoming'
import type { Words } from '../words'

/** Is it needed, is it in time, what happens without it. */
export function verdict({ order, hangs, reach, days }: Purchase, words: Words): string {
  const say = (key: string, facts = {}, count?: number): string => words.say(`erp.buy.verdict.${key}`, facts, count)
  const [first] = hangs
  if (first !== undefined) {
    const customer = first.sale === null ? '' : ` ${say('customer', { order: first.sale.id, customer: first.sale.customer })}`
    if (first.until !== null) return say('late', { order: first.order, day: first.day, until: first.until }) + customer
    return say(order.decideWhy === 'hall' ? 'hall' : 'needed', { order: first.order, op: first.op, day: first.day, by: order.decideBy ?? undefined }) + customer
  }
  const [stock] = reach
  if (stock === undefined) return say('service')
  // The end of what the plan knows, not the lowest day: that one no order of today can change any more.
  return [say('nobody'), say('left', { quantity: stock.before.at(-1), unit: stock.unit, day: days.at(-1) }), stock.lasts === null ? '' : say('lasts', {}, stock.lasts)].join(' ').trim()
}

export function standing(purchase: Purchase, words: Words): string {
  const { order, hangs } = purchase
  const say = (key: string, facts = {}, count?: number): string => words.say(`erp.buy.now.${key}`, facts, count)
  const { status, arrivedAt, dock, announced, due, overdue, moved } = order
  if (status === 'received') return say('received', { day: arrivedAt ?? '', time: words.time(arrivedAt ?? '') })
  if (status === 'approval') return verdict(purchase, words)
  if (status === 'returned') return say('returned')

  const comes = status === 'arrived' ? say('arrived', { dock: dock ?? '', time: words.time(arrivedAt ?? '') })
    : announced !== null ? say('window', { from: announced[0], to: announced[1] })
    : overdue > 0 ? say('overdue', { day: due ?? '' }, overdue)
    : moved > 0 ? say('later', { day: due ?? '' }, moved) : say('comes', { day: due ?? '' })
  const late = new Set(hangs.flatMap(({ until, sale }) => (until !== null && sale !== null && sale.daysLate > 0 ? [sale.id] : [])))
  if (late.size > 0) return `${comes} ${say('late', {}, late.size)}`
  // Somebody waits without a customer noticing: the list below names who.
  if (hangs.some(({ until }) => until !== null)) return comes
  return `${comes} ${hangs.length > 0 ? say('inTime') : words.say('erp.buy.verdict.nobody')}`
}
