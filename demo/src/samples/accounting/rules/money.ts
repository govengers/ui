// Money is integer cents everywhere; only the page writes it with a point (parts/money.ts).
export const sum = (amounts: readonly number[]): number => amounts.reduce((total, amount) => total + amount, 0)

/** A tax on a net amount, rounded to the cent as a commercial rounding does. */
export const percentOf = (net: number, percent: number): number => Math.round((net * percent) / 100 + 1e-6)

/** The tax inside an amount that already holds it. */
export const taxWithin = (gross: number, percent: number): number => Math.round((gross * percent) / (100 + percent))

/** The VAT return takes its bases in whole euros, without rounding up. */
export const wholeEuros = (cents: number): number => Math.trunc(cents / 100) * 100

/** Whole days from one date to another, both as yyyy-mm-dd. */
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10)
}

export const monthOf = (date: string): string => date.slice(0, 7)

/** 2026-11 and 1 is 2026-12. */
export function addMonths(month: string, count: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7)
}

export const lastDayOf = (month: string): string => addDays(`${addMonths(month, 1)}-01`, -1)
