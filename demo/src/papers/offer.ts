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
