// A table as a file for a spreadsheet, made in the browser. Amounts come in cents and leave with a point.
export type CsvCell = string | number | undefined

const cell = (value: CsvCell): string => {
  const text = value === undefined ? '' : typeof value === 'number' ? (value / 100).toFixed(2) : value
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}
/** With the mark that lets spreadsheets read umlauts. */
export const csvOf = (rows: readonly (readonly CsvCell[])[]): string => `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`

export function downloadText(name: string, text: string, type = 'text/csv'): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
