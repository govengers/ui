// What a booking has cost: the fares of Ormsund Ferries, one way, by who and what travels.
import type { Cents, Party, RefundLine } from '../model'

export const fares: Required<Party> = { adults: 1480, children: 740, cars: 4650, vans: 6800, bicycles: 500, dogs: 350 }

export function fareOf(party: Party): Cents {
  return (Object.keys(fares) as (keyof Party)[]).reduce((sum, key) => sum + fares[key] * (party[key] ?? 0), 0)
}
/** The lines that are still in: all but those somebody left out. */
export const kept = (lines: readonly RefundLine[]): RefundLine[] => lines.filter((line) => line.choice !== 'leave')
export const sumOf = (lines: readonly RefundLine[]): Cents => kept(lines).reduce((sum, line) => sum + fareOf(line.party), 0)
