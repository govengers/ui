// How the papers write figures and days. They are printed in English whatever language the
// application speaks, so that a field and the page it was read from say the same.
import { monthName, parts } from '../model/time'
import type { Cents, Day } from '../model/types'

const money = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 })
/** 1245478 is "12,454.78"; a real minus sign. */
export const printMoney = (cents: Cents): string => money.format(cents / 100).replace('-', '\u2212')
export const printNumber = (value: number): string => whole.format(value).replace('-', '\u2212')
/** "11 January 2027" */
export const printDay = (value: Day): string => {
  const [year, month, date] = parts(value)
  return `${date} ${monthName(month)} ${year}`
}
/** "11.01.2027", for tables and stamps. */
export const printShortDay = (value: Day): string => value.split('-').reverse().join('.')
/** Tenths of a degree: -214 is "−21.4". */
export const printTenths = (value: number): string => (value / 10).toFixed(1).replace('-', '\u2212')

export const vatRate = 19
/** Rounded to the cent, half up. */
export const share = (cents: Cents, percent: number): Cents => Math.round((cents * percent) / 100)
export interface Totals {
  net: Cents
  vat: Cents
  gross: Cents
}
export function totals(net: Cents): Totals {
  const vat = share(net, vatRate)
  return { net, vat, gross: net + vat }
}
export const lineAmount = ({ quantity, price }: { quantity: number; price: Cents }): Cents => Math.round(quantity * price)
export const lineTotals = (lines: readonly { quantity: number; price: Cents }[]): Totals => totals(lines.reduce((sum, line) => sum + lineAmount(line), 0))
/** `rate` in hundredths of a cent, as utilities quote it: 18.34 ct. */
export const energyAmount = ({ before, after }: { before: number; after: number }, rate: number): Cents => Math.round(((after - before) * rate) / 100)
