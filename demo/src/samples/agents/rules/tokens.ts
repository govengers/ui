// What a step costs: its tokens at the price of its model. Prices are euros per million tokens.
import type { Cents, Model, Step } from '../model'

export const prices: Record<Model, { read: number; cached: number; written: number }> = {
  Large: { read: 2.8, cached: 0.28, written: 14 },
  Small: { read: 0.4, cached: 0.04, written: 2 },
}
type Tokens = Pick<Step, 'model' | 'read' | 'cached' | 'written'>

/** In euros, not rounded: the steps of a run are added first and rounded once. */
export function costOf({ model, read, cached, written }: Tokens): number {
  if (model === null) return 0
  const price = prices[model]
  return (read * price.read + cached * price.cached + written * price.written) / 1_000_000
}
export const centsOf = (steps: readonly Tokens[]): Cents => Math.round(steps.reduce((sum, step) => sum + costOf(step), 0) * 100)

export const nothing: Tokens = { model: null, read: 0, cached: 0, written: 0 }

/** The tokens behind an amount, in the usual mix: about half of it for reading, a tenth for writing. Written is 50 times, read 10 times the price of a cached token. */
export function spend(cents: number, model: Model = 'Large'): Tokens {
  if (cents === 0) return nothing
  const units = Math.round((cents / 100) * 1_000_000 / prices[model].cached)
  const written = Math.round((units * 0.12) / 50)
  const read = Math.round((units * 0.54) / 10)
  return { model, read, written, cached: units - 50 * written - 10 * read }
}
