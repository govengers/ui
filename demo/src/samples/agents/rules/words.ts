// Amounts and counts inside what an agent writes. Its sentences are data and English; what the application
// says itself stands in messages.ts and is formatted there.
import type { Cents } from '../model'

const money = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })
export const euros = (cents: Cents): string => money.format(cents / 100)
export const count = (n: number, [one, many]: readonly [string, string]): string => `${n} ${n === 1 ? one : many}`
export const refunds = ['refund', 'refunds'] as const
/** In the middle of a sentence: "Maren Toft approved 13 refunds". */
export const goingOn = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1)
export const clock = (at: number): string => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const date = (at: number): string => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** The name of something somebody wrote: its first line, and of a long one as many whole words as there is room for. */
export function titleOf(text: string, most: number): string {
  const line = text.trim().split('\n')[0]!.trim()
  if (line.length <= most) return line
  // The last space may stand right behind the last word that fits. One word without an end is cut where it is.
  const end = line.lastIndexOf(' ', most)
  return `${line.slice(0, end > 0 ? end : most).replace(/[\s,;:.]+$/, '')}…`
}
/** The job of an agent as a line about it: "You pay back guests." is "Pay back guests." */
export const jobOf = (job: string): string => { const said = job.replace(/^You /, ''); return said.charAt(0).toUpperCase() + said.slice(1) }
