// What a roastery takes out of its accounts, for the demos of jobs that end in a file: a table for each, always the same
// for the same name, shown and saved from the same rows. Everything in it is made up.
export interface Export { columns: readonly [string, string]; rows: readonly (readonly [string, string])[] }

const money = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** A number from 0 to 1 that belongs to a text. */
function share(text: string): number {
  let hash = 2166136261
  for (const letter of text) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619)
  return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32
}

const coffees = ['Brazil Santos', 'Colombia Huila', 'Ethiopia Yirgacheffe', 'Guatemala Antigua', 'House blend', 'Espresso blend', 'Decaf Peru', 'Kenya Nyeri']
const warehouses = ['North', 'Harbour', 'Shop']

/** `customers` are the names that stand in the application. */
export function exportOf(title: string, customers: readonly string[]): Export {
  if (/orders/i.test(title)) {
    const year = /\d{4}/.exec(title)?.[0] ?? '2026'
    return { columns: ['Order', 'EUR'], rows: Array.from({ length: 240 }, (_, index) => [`${year}-${String(index + 1).padStart(4, '0')}, ${customers[Math.floor(share(`${year}${index}`) * customers.length)]}`, money.format(40 + share(`${title}${index}`) * 900)]) }
  }
  if (/stock/i.test(title)) return { columns: ['Coffee', 'kg'], rows: warehouses.flatMap((place) => coffees.map((coffee) => [`${coffee}, ${place}`, String(Math.round(share(place + coffee) * 420))] as const)) }
  if (/price/i.test(title)) return { columns: ['Coffee, 1 kg', 'EUR'], rows: coffees.map((coffee) => [coffee, money.format(18 + Math.round(share(coffee) * 30) / 2)]) }
  const revenue = customers.map((name) => ({ name, amount: 90 + share(title + name) ** 3 * 12_400 })).sort((one, other) => other.amount - one.amount)
  return { columns: ['Customer', 'EUR'], rows: revenue.map(({ name, amount }) => [name, money.format(amount)]) }
}

/** With semicolons, for the numbers have commas. */
export const csvOf = ({ columns, rows }: Export): string => `${[columns, ...rows].map((row) => row.join(';')).join('\n')}\n`
