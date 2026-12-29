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
  const [stock, ...others] = reach
  if (stock === undefined) return say('service')
  // Of several each lasts as long as it does: one sentence for all of them would be about one.
  if (others.length > 0) return [say('nobodyOf'), ...reach.flatMap(({ name, lasts }) => (lasts === null ? [] : [say('lastsOf', { name }, lasts)]))].join(' ')
  // The end of what the plan knows, not the lowest day: that one no order of today can change any more.
  // A gap it does not close is said, or the picture under it looks like a reason for a yes.
  const least = Math.min(...stock.after)
  return [
    say('nobody'), say('left', { quantity: stock.before.at(-1), unit: stock.unit, day: days.at(-1) }), stock.lasts === null ? '' : say('lasts', {}, stock.lasts),
    least < 0 ? say('gap', { quantity: -least, unit: stock.unit, day: days[stock.after.indexOf(least)] }) : '',
  ].filter(Boolean).join(' ')
}

export function standing(purchase: Purchase, words: Words): string {
  const { order, hangs } = purchase
  const say = (key: string, facts = {}, count?: number): string => words.say(`erp.buy.now.${key}`, facts, count)
  const { status, arrivedAt, dock, announced, due, overdue, moved, delays, offer } = order
  const isService = order.lines.length === 0
  if (status === 'received') return say(isService ? 'serviceDone' : 'received', { day: arrivedAt ?? '', time: words.time(arrivedAt ?? '') })
  if (status === 'approval') return verdict(purchase, words)
  if (status === 'returned') return say('returned')

  // The express part, and the rest that stays: one day would say too little.
  const parts = [...new Set(order.lines.filter((line) => line.received < line.quantity).map((line) => line.due))].sort()
  const comes = status === 'arrived' ? say('arrived', { dock: dock ?? '', time: words.time(arrivedAt ?? '') })
    : announced !== null ? say('window', { from: announced[0], to: announced[1] })
    : isService ? due === null ? words.say('erp.buy.verdict.service') : say(overdue > 0 ? 'serviceLate' : 'serviceBy', { day: due }, overdue)
    : overdue > 0 ? say('overdue', { day: due ?? '' }, overdue)
    : parts.length > 1 ? say('parts', { days: words.list(parts.map(words.day)) })
    : moved > 0 ? say('later', { day: due ?? '' }, moved) : say('comes', { day: due ?? '' })
  if (isService) return comes
  const asked = order.askedAt === null || status !== 'ordered' ? [] : [say(overdue > 0 ? 'askedWhen' : 'askedEarlier', { time: words.time(order.askedAt) })]
  // What the supplier offered is the way out: it stands where the delay is said.
  if (delays.length > 0) return [comes, say('late', {}, delays.length), ...asked, ...(offer === null ? [] : [say('offer', { ...offer, freight: words.money(offer.freight) })])].join(' ')
  // Somebody waits without a customer noticing: the list below names who.
  if (hangs.some(({ until }) => until !== null)) return [comes, ...asked].join(' ')
  return [comes, hangs.length > 0 ? say('inTime') : words.say('erp.buy.verdict.nobody'), ...asked].join(' ')
}
