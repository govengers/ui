// An offer of a joiner on three pages, for the demos of what shows documents. Everything in it is made up.
export const offer = {
  number: '2214',
  from: 'Akselsen Joinery',
  to: 'Rosa Lindgaard',
  date: '16.11.2026',
  until: '15.01.2027',
  start: '01.03.2027',
  days: 14,
  rows: [
    { what: 'Take out, strip and repair the sash', count: 12, each: 186 },
    { what: 'New bottom rail in larch, scarfed in', count: 6, each: 94.5 },
    { what: 'Float glass 3 mm, cut, bedded and puttied', count: 24, each: 31.25 },
    { what: 'Cords, pulleys and weights for one window', count: 6, each: 48 },
    { what: 'Linseed oil paint, three coats, per sash', count: 12, each: 72 },
    { what: 'Scaffold on the street side, two weeks', count: 1, each: 640 },
  ],
} as const

export const net = offer.rows.reduce((sum, { count, each }) => sum + count * each, 0)
export const vat = Math.round(net * 19) / 100
export const total = net + vat
export const money = (value: number): string => new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)

/** The letter over the prices, and the terms after them. A part with a `mark` is a place somebody can be led to. */
export const subject = 'Six box windows on the street side'
export const greeting = 'Dear Ms Lindgaard, thank you for showing us the house. The frames are sound; what has gone is the lower rail of every window and the paint. We repair what can be repaired and make new only what has to be.'
export interface Term { title: string; parts: (string | { mark: string; text: string })[] }
/** The version before had other terms of payment. */
export const terms = (earlier = false): Term[] => [
  { title: '1. The work', parts: ['We take the sashes out one window at a time, so that no room stands open over night. Old paint is softened with infrared heat, not burnt off, because the lower layers contain lead. The old glass is kept wherever it survives; about four panes in ten do.'] },
  { title: '2. The wood', parts: ['New rails are cut from slow-grown larch with less than 12% moisture and scarfed into the old stiles at a slope of one to eight. Every joint is glued and pinned. Nothing is filled that carries weight.'] },
  { title: '3. When', parts: ['We begin on ', { mark: 'start', text: offer.start }, ` and need about three weeks. Linseed oil paint dries slowly: below five degrees we stop painting, and the last coat may follow in April. The scaffold stands on the pavement; the city asks for ${offer.days} days of notice, which we take care of.`] },
  { title: '4. What is not in it', parts: ['Repairs to the plaster, the sills outside and the shutters. If we find rot in a frame we show it to you before we go on, and offer that work on its own.'] },
  { title: '5. Payment', parts: [{ mark: 'deposit', text: earlier ? 'Half' : 'A third' }, ' of the total once the scaffold is up, the balance ', { mark: 'terms', text: earlier ? 'within 30 days' : 'within 14 days' }, ' of the last window going back in.'] },
  { title: '6. Warranty', parts: ['Five years on every joint we made, two years on the paint. The putty needs a look after the first winter; that visit is part of the offer.'] },
  { title: '7. Your order', parts: [`The offer holds until ${offer.until}. To order, sign below and send one copy back, or answer by mail with the number of the offer.`] },
]
