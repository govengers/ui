// The documents agents write, as Markdown made from rows, and the way back: which columns and rows a table
// shows can be read from the table itself, so a version stores nothing but its text.
import { brandt, fuel, isAtRisk, litres, saturday, type Crossing } from '../data/saturday'
import type { DiffBlock } from '../../../../../ui/blocks/Diff/diff'
import { count, euros } from './words'

/** One line of a Markdown table. */
export const rowOf = (...cells: (string | number)[]): string => `| ${cells.join(' | ')} |`
export const cellsOf = (line: string): string[] => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.replaceAll('**', '').trim())
export const isRow = (line: string): boolean => line.trim().startsWith('|')
export const isRule = (line: string): boolean => /^\|[\s|:-]+\|$/.test(line.trim())
const bold = (text: string | number, really: boolean): string => (really && text !== '' ? `**${text}**` : `${text}`)

// ---- the sailings at risk ----
export type Column = 'bookings' | 'guests' | 'cars' | 'ship'
const heads: Record<Column, string> = { ship: 'Ship', bookings: 'Bookings', guests: 'Guests', cars: 'Cars' }
const inOrder = Object.keys(heads) as Column[]
export interface RiskTable { columns: Column[]; sailings: string[] }

export function riskTable({ columns, sailings }: RiskTable = { columns: ['bookings'], sailings: saturday.map(({ sailing }) => sailing) }): string {
  const shown = inOrder.filter((column) => columns.includes(column))
  const rows = saturday.filter(({ sailing }) => sailings.includes(sailing))
  const risky = rows.filter(isAtRisk)
  // The sailings that will take place need no counting: the sum is about the others.
  const cell = (row: Crossing, column: Column): string | number => (column === 'ship' ? row.ship : isAtRisk(row) ? row[column] : '')
  const total = (column: Column): string => (column === 'ship' ? '' : bold(risky.reduce((sum, row) => sum + row[column], 0), true))
  return [
    rowOf('Sailing', 'Wind', ...shown.map((column) => heads[column])),
    rowOf('---', '---:', ...shown.map((column) => (column === 'ship' ? '---' : '---:'))),
    ...rows.map((row) => rowOf(bold(row.sailing, isAtRisk(row)), bold(`${row.wind} m/s`, isAtRisk(row)), ...shown.map((column) => cell(row, column)))),
    rowOf(`**${risky.length} at risk**`, '', ...shown.map(total)),
  ].join('\n')
}
/** Which columns and sailings a table of sailings shows. */
export function readRiskTable(markdown: string): RiskTable {
  const [head = '', , ...rows] = markdown.split('\n').filter(isRow)
  return { columns: inOrder.filter((column) => cellsOf(head).includes(heads[column])), sailings: rows.map((line) => cellsOf(line)[0]!).filter((name) => saturday.some(({ sailing }) => sailing === name)) }
}

// ---- the price of fuel ----
export interface FuelTable { change: boolean; cost: boolean }
const fuelHeads = { change: 'Change', cost: `${litres.toLocaleString('en')} litres` }
export function fuelTable({ change, cost }: FuelTable = { change: false, cost: false }): string {
  return [
    rowOf('Month', '€ per litre', ...(change ? [fuelHeads.change] : []), ...(cost ? [fuelHeads.cost] : [])),
    rowOf('---', '---:', ...(change ? ['---:'] : []), ...(cost ? ['---:'] : [])),
    ...fuel.map(({ month, price }, at) => {
      const before = fuel[at - 1]?.price
      return rowOf(month, price.toFixed(3), ...(change ? [before === undefined ? '' : `+${((price / before - 1) * 100).toFixed(1)}%`] : []), ...(cost ? [euros(price * litres * 100)] : []))
    }),
  ].join('\n')
}
export const readFuelTable = (markdown: string): FuelTable => ({ change: markdown.includes(`| ${fuelHeads.change} |`), cost: markdown.includes(`| ${fuelHeads.cost} |`) })
/** The table of a price as points of a line: first column against second. */
export const pointsOf = (markdown: string): { label: string; value: number }[] => markdown.split('\n').filter((line) => isRow(line) && !isRule(line)).slice(1).map((line) => { const [label = '', value = ''] = cellsOf(line); return { label, value: Number(value) } })

export const brandtTable = (): string => [
  rowOf('Paid', 'Invoice', 'For', 'Amount'), rowOf('---', '---', '---', '---:'),
  ...brandt.map(({ day, invoice, what, cents }) => rowOf(day, invoice, what, euros(cents))),
  rowOf(`**${count(brandt.length, ['invoice', 'invoices'])}**`, '', '', `**${euros(brandt.reduce((sum, { cents }) => sum + cents, 0))}**`),
].join('\n')

// ---- comparing two versions ----
/** The parts of a document for Diff: a paragraph each, and of a table one line per row that says its columns. */
export function blocksOf(markdown: string): DiffBlock[] {
  return markdown.split(/\n{2,}/).flatMap((part): DiffBlock[] => {
    const lines = part.split('\n').filter((line) => line.trim() !== '')
    if (!isRow(lines[0] ?? '')) return part.trim() === '---' || lines.length === 0 ? [] : [{ text: plainOf(part) }]
    const [head = '', ...rows] = lines.filter((line) => !isRule(line))
    const names = cellsOf(head)
    return rows.map((line) => {
      const cells = cellsOf(line)
      // Where a cell is empty its column says nothing about the row.
      return { id: cells[0]!, text: [cells[0], ...cells.slice(1).flatMap((cell, at) => (cell === '' ? [] : [`${names[at + 1]} ${cell}`]))].join(', ') }
    })
  })
}
/** The words of a part without its marks. */
export const plainOf = (markdown: string): string => markdown.replace(/[*_`#]+/g, '').replace(/^[-•]\s+/gm, '').trim()
export const wordsIn = (markdown: string): number => plainOf(markdown.replace(/^---$/gm, '')).split(/\s+/).filter(Boolean).length
