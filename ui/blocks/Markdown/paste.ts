// What a paste becomes: a table out of a spreadsheet or a web page a markdown table, an address over
// selected words a link. Everything else stays what the browser makes of it.

/** The rows of the first table in pasted HTML; a table of one cell is just text. */
export function rowsOf(html: string): string[][] {
  if (!/<table[\s>]/i.test(html)) return []
  // Parsed apart from the page: nothing in it runs or loads.
  const table = new DOMParser().parseFromString(html, 'text/html').querySelector('table')
  return useful(gridOf([...table?.rows ?? []]))
}

/** Every cell in its column. A cell over several rows is said in each of them, or an amount would stand under another heading; over several columns once. */
function gridOf(rows: readonly HTMLTableRowElement[]): string[][] {
  const grid: string[][] = rows.map(() => [])
  rows.forEach((row, y) => {
    let x = 0
    for (const cell of row.cells) {
      while (grid[y]![x] !== undefined) x += 1
      const down = cell.rowSpan === 0 ? rows.length - y : Math.min(cell.rowSpan, rows.length - y)
      for (let below = 0; below < down; below += 1) for (let along = 0; along < cell.colSpan; along += 1) grid[y + below]![x + along] = along === 0 ? cell.textContent ?? '' : ''
      x += cell.colSpan
    }
  })
  return grid.map((row) => Array.from(row, (cell) => cell ?? ''))
}

/** The same out of text with tabs, as long as every line has as many. */
export function rowsOfTabs(text: string): string[][] {
  const rows = text.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((line) => line.split('\t'))
  return rows.length > 1 && rows[0]!.length > 1 && rows.every((row) => row.length === rows[0]!.length && row[0] !== '') ? useful(rows) : []
}

function useful(rows: string[][]): string[][] {
  const clean = rows.map((row) => row.map((cell) => cell.replace(/\s+/g, ' ').trim())).filter((row) => row.some((cell) => cell !== ''))
  const width = Math.max(0, ...clean.map((row) => row.length))
  return clean.length > 1 && width > 1 ? clean.map((row) => [...row, ...Array<string>(width - row.length).fill('')]) : []
}

const figure = /^[-+−]?\s*[\p{Sc}]?\s*\d[\d.,'’\s]*\s*(%|[\p{Sc}]|[A-Z]{3})?$/u

/** Rows as a markdown table: the first is its head, columns of figures stand right, all as wide as their longest cell. */
export function tableMarkdown(rows: readonly (readonly string[])[]): string {
  const cells = rows.map((row) => row.map((cell) => cell.replace(/\\/g, '\\\\').replace(/\|/g, '\\|')))
  const [head = [], ...body] = cells
  const widths = head.map((_, column) => Math.min(40, Math.max(3, ...cells.map((row) => [...row[column] ?? ''].length))))
  const right = head.map((_, column) => body.every((row) => row[column] === '' || figure.test(row[column] ?? '')) && body.some((row) => row[column] !== ''))
  const line = (row: readonly string[]): string => `| ${row.map((cell, column) => (right[column] ? cell.padStart(widths[column]!) : cell.padEnd(widths[column]!))).join(' | ')} |`
  return [line(head), `| ${widths.map((width, column) => (right[column] ? `${'-'.repeat(width - 1)}:` : '-'.repeat(width))).join(' | ')} |`, ...body.map(line)].join('\n')
}

/** The address, if a pasted text is one and nothing else. */
export function addressOf(text: string): string | undefined {
  const trimmed = text.trim()
  return /^(https?:\/\/|mailto:)\S+$/i.test(trimmed) ? trimmed.replace(/[()\s]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`) : undefined
}
