// lines: what a line of an invoice, an order or a quote is, and what the lines come to. Everything is a
// whole number of cents, worked out in whole numbers all the way (quantities and percentages are read
// digit by digit), so the page, the paper and the server cannot be a cent apart.
import type { ListOption } from '../../listbox'

/** The columns a line can have, in the order they are gone through. */
export const lineFields = ['text', 'quantity', 'unit', 'price', 'discount', 'tax'] as const
export type LineField = (typeof lineFields)[number]
/** What is wrong with a line, by its field. */
export type LineErrors = Partial<Record<LineField, string>>

export interface Line {
  id: string
  /** Without it something with a price. `text`: only words. `discount`: taken off everything above it. */
  kind?: 'text' | 'discount' | undefined
  /** The record it was made from: the article's id. */
  item?: string | number | null | undefined
  text: string
  quantity?: number | null | undefined
  unit?: string | undefined
  /** For one, in whole cents (with `digits` in smaller ones). Of a discount: the amount it takes off, in cents. */
  price?: number | null | undefined
  /** In percent: off this line, or, of a discount, off everything above it. */
  discount?: number | null | undefined
  /** The `value` of one of the taxes. */
  tax?: string | undefined
}

/** One of the rates to choose from: `{ value: 'full', label: '19 %', rate: 19 }`. */
export interface Tax extends ListOption {
  value: string
  /** In percent. */
  rate: number
}

export interface SumRules {
  taxes?: readonly Tax[] | undefined
  /** Prices hold the tax already, as in a shop. */
  gross?: boolean | undefined
  /** How many decimals a price has more than an amount: 2 for a price of 0.0125. */
  finer?: number | undefined
}

export interface TaxSum { tax: Tax; /** What it is worked out on. */ net: number; amount: number }

export interface Sums {
  /** What each line comes to; null while its quantity or price is missing, more than all of it is taken off, or an amount is taken off nothing. */
  amounts: Readonly<Record<string, number | null>>
  /** What each discount is taken off. */
  above: Readonly<Record<string, number>>
  net: number
  /** One entry per rate that occurs, in the order of `taxes`. */
  taxes: TaxSum[]
  tax: number
  /** Net and tax. */
  total: number
  /** The lines that are not in the total, for they have no amount yet, and those whose rate is none of `taxes`: no tax is added for them. */
  open: string[]
  untaxed: string[]
}

/** A number as people write it, exactly: 1.5 is 15 of 10. */
function exact(value: number): [top: bigint, bottom: bigint] {
  const [whole = '0', fraction = ''] = (String(value).includes('e') ? value.toFixed(12) : String(value)).split('.')
  return [BigInt(whole + fraction), 10n ** BigInt(fraction.length)]
}

/** Half a cent goes up, and for what is given back down: the way it is done by hand. */
function rounded(top: bigint, bottom: bigint): number {
  const size = top < 0n ? -top : top
  const cents = Number((2n * size + bottom) / (2n * bottom))
  return top < 0n && cents !== 0 ? -cents : cents
}

/** So many percent of an amount. */
export function percentOf(amount: number, percent: number): number {
  const [top, bottom] = exact(percent)
  return rounded(BigInt(amount) * top, bottom * 100n)
}

/** The tax inside an amount that holds it already. */
export function taxWithin(amount: number, percent: number): number {
  const [top, bottom] = exact(percent)
  return rounded(BigInt(amount) * top, 100n * bottom + top)
}

/** What is no part of a whole is not worked out, or a slip of the finger is a total. */
const isPart = (percent: number): boolean => percent >= 0 && percent <= 100

/** Quantity times price, less its discount, rounded once at the end. */
export function amountOf({ quantity, price, discount }: Pick<Line, 'quantity' | 'price' | 'discount'>, finer = 0): number | null {
  if (typeof quantity !== 'number' || typeof price !== 'number' || !isPart(discount ?? 0)) return null
  const [pieces, ofPieces] = exact(quantity)
  const [percent, ofPercent] = exact(discount ?? 0)
  return rounded(pieces * BigInt(price) * (100n * ofPercent - percent), ofPieces * 100n * ofPercent * 10n ** BigInt(finer))
}

/** An amount dealt out in proportion, to the last cent: the parts always add up to it. */
export function dealt(amount: number, weights: readonly number[]): number[] {
  const all = weights.reduce((sum, weight) => sum + weight, 0)
  if (all === 0) return weights.map(() => 0)
  const parts = weights.map((weight, index) => {
    const share = BigInt(amount) * BigInt(weight)
    const whole = share / BigInt(all)
    const rest = share % BigInt(all)
    // Down in every case, so that what is missing is dealt out below.
    const down = rest !== 0n && (rest < 0n) !== (all < 0) ? whole - 1n : whole
    return { index, down: Number(down), rest: Number(share - down * BigInt(all)) / all }
  })
  const missing = amount - parts.reduce((sum, part) => sum + part.down, 0)
  const next = [...parts].sort((a, b) => b.rest - a.rest || a.index - b.index).slice(0, missing).map(({ index }) => index)
  return parts.map(({ index, down }) => (next.includes(index) ? down + 1 : down))
}

const sum = (amounts: Iterable<number>): number => [...amounts].reduce((all, amount) => all + amount, 0)

/**
 * What the lines come to. Every line is rounded to the cent, the tax once per rate on the sum of its
 * lines. A discount is taken off all lines above it, each rate bearing its part.
 */
export function sumLines(lines: readonly Line[], { taxes = [], gross = false, finer = 0 }: SumRules = {}): Sums {
  const amounts: Record<string, number | null> = {}
  const above: Record<string, number> = {}
  /** By rate, what its lines come to so far. */
  const bases = new Map<string | undefined, number>()
  const open: string[] = []
  const untaxed: string[] = []
  for (const line of lines) {
    if (line.kind === 'text') continue
    if (line.kind === 'discount') {
      const before = [...bases.values()]
      const all = (above[line.id] = sum(before))
      const off = typeof line.discount === 'number' ? (isPart(line.discount) ? percentOf(all, line.discount) : null) : isUnplaced(line, all) ? null : line.price ?? null
      const parts = dealt(off ?? 0, before)
      amounts[line.id] = off === null ? null : 0 - sum(parts)
      if (off === null) open.push(line.id)
      ;[...bases.keys()].forEach((rate, index) => bases.set(rate, before[index]! - parts[index]!))
      continue
    }
    const amount = (amounts[line.id] = amountOf(line, finer))
    if (amount === null) open.push(line.id)
    else bases.set(line.tax, (bases.get(line.tax) ?? 0) + amount)
    if (taxes.length > 0 && !taxes.some(({ value }) => value === line.tax)) untaxed.push(line.id)
  }
  const sums = taxes.flatMap((tax): TaxSum[] => {
    const base = bases.get(tax.value) ?? 0
    if (base === 0) return []
    const amount = gross ? taxWithin(base, tax.rate) : percentOf(base, tax.rate)
    return [{ tax, net: gross ? base - amount : base, amount }]
  })
  const tax = sum(sums.map(({ amount }) => amount))
  const net = sum(bases.values()) - (gross ? tax : 0)
  return { amounts, above, net, taxes: sums, tax, total: net + tax, open, untaxed }
}

/** A discount of so much with nothing above it to take it off: as a 0 it would be granted and never given. */
export const isUnplaced = ({ kind, discount, price }: Line, above: number | undefined): boolean => kind === 'discount' && typeof discount !== 'number' && Boolean(price) && !above

/** What a line needs before it has an amount; none where something stands there that cannot be. */
export function lacking({ kind, quantity, price, discount }: Line): 'quantity' | 'price' | 'discount' | undefined {
  if (kind === 'text') return undefined
  if (kind === 'discount') return typeof discount === 'number' || typeof price === 'number' ? undefined : 'discount'
  return typeof quantity !== 'number' ? 'quantity' : typeof price !== 'number' ? 'price' : undefined
}

/** Nothing was entered: such a line is none, and goes when somebody leaves it. */
export function isBlank({ kind, text, item, price, discount }: Line): boolean {
  if (kind === 'discount') return false
  return text.trim() === '' && item == null && price == null && discount == null
}

let made = 0
/** An id for a line that no server has seen yet. */
export function lineId(): string {
  made += 1
  return `new-${Date.now().toString(36)}-${made}`
}

/** An article or a service to pick: what it brings into the line, all of which can be changed there. */
export interface LineOption extends ListOption {
  /** The words on the line; without it the label. */
  text?: string | undefined
  unit?: string | undefined
  price?: number | null | undefined
  tax?: string | undefined
}
