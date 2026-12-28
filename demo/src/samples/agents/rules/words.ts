// Amounts and counts inside what an agent writes. Its sentences are data and English; what the application
// says itself stands in messages.ts and is formatted there.
import type { Cents } from '../model'

const money = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })
export const euros = (cents: Cents): string => money.format(cents / 100)
export const count = (n: number, [one, many]: readonly [string, string]): string => `${n} ${n === 1 ? one : many}`
export const refunds = ['refund', 'refunds'] as const
export const clock = (at: number): string => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
