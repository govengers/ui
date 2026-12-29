// The amounts of a month as a file for a spreadsheet: one line per day and agent, so that whoever closes the
// month can add them up again.
import type { Costs } from '../rules/costs'
import type { CostRow } from './useCosts'

const cell = (text: string): string => (/[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text)
const amount = (cents: number): string => (cents / 100).toFixed(2)

/** The days of the present month; of a month before it, only the sums. */
export function csvOf(month: string, costs: Costs | null, rows: readonly CostRow[]): string {
  const lines = costs === null
    ? [['Month', 'Agent', 'EUR'], ...rows.map((row) => [month, row.agent.name, amount(row.spent)])]
    : [['Date', 'Agent', 'EUR'], ...Array.from({ length: costs.days.length }, (_, day) => costs.agents.map(({ agent, days }) => [`${month}-${String(day + 1).padStart(2, '0')}`, agent.name, amount(days[day]!)])).flat()]
  return lines.map((line) => line.map(cell).join(',')).join('\r\n')
}
export function download(name: string, text: string): void {
  const address = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href: address, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(address), 1000)
}
