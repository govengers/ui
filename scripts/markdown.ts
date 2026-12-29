// The little Markdown the cards are written in: front matter, sections, tables and lists. Code
// fences are respected (a `## 2.4.1` or a pipe inside one is not a heading or a row).

/** The front matter as flat `key: value` lines, and what follows it; `undefined` without one. */
export function frontMatter(text: string): { fields: Record<string, string>; body: string } | undefined {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text)
  if (!match) return undefined
  const fields: Record<string, string> = {}
  for (const line of match[1]!.split('\n')) {
    const colon = line.indexOf(':')
    // A value with a colon in it may stand in quotes, as YAML wants it.
    if (colon > 0) fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim().replace(/^(["'])(.*)\1$/, '$2')
  }
  return { fields, body: match[2]! }
}

/** `[a, b, c]` or `a, b, c` to a list; empty for `[]` or nothing. */
export function list(value: string | undefined): string[] {
  return (value ?? '').replace(/^\[|\]$/g, '').split(',').map(item => item.trim()).filter(Boolean)
}

/** The text under each `## Heading`, in the order of the file; what stands before the first is under `''`. Of two headings that read the same the texts are joined, so that none is lost; a card may not have them (cards.ts). */
export function sections(body: string): Map<string, string> {
  const out = new Map<string, string[]>()
  for (const { title, lines } of parts(body)) out.set(title, [...out.get(title) ?? [], ...lines])
  return new Map([...out].map(([title, lines]) => [title, lines.join('\n').trim()]))
}

/** The headings that stand there more than once. */
export function repeated(body: string): string[] {
  const titles = parts(body).map(({ title }) => title)
  return [...new Set(titles.filter((title, index) => titles.indexOf(title) !== index))]
}

function parts(body: string): { title: string; lines: string[] }[] {
  const out: { title: string; lines: string[] }[] = [{ title: '', lines: [] }]
  let fenced = false
  for (const line of body.split('\n')) {
    if (/^\s*```/.test(line)) fenced = !fenced
    const heading = fenced ? null : /^## (.+?)\s*$/.exec(line)
    if (heading) out.push({ title: heading[1]!, lines: [] })
    else out.at(-1)!.lines.push(line)
  }
  return out
}

/** Where the first table of a text begins and ends; one in a code fence is an example, not a table. */
function firstTable(lines: readonly string[]): [start: number, end: number] | undefined {
  let fenced = false
  const start = lines.findIndex(line => {
    if (/^\s*```/.test(line)) fenced = !fenced
    return !fenced && line.startsWith('|')
  })
  if (start < 0) return undefined
  const end = lines.findIndex((line, index) => index > start && !line.startsWith('|'))
  return [start, end < 0 ? lines.length : end]
}

/** The rows of the first table in a text, each keyed by the table's own column heads. */
export function table(text: string | undefined): Record<string, string>[] {
  const lines = (text ?? '').split('\n')
  const place = firstTable(lines)
  if (!place) return []
  const [head, , ...rows] = lines.slice(...place).map(cells)
  return rows.map(row => Object.fromEntries((head ?? []).map((title, index) => [title, row[index] ?? ''])))
}

/** Every table of a text. */
export function tables(text: string | undefined): Record<string, string>[][] {
  const lines = (text ?? '').split('\n')
  const place = firstTable(lines)
  return place ? [table(text), ...tables(lines.slice(place[1]).join('\n'))] : []
}

/** What stands before and behind the first table of a text: what its rows leave open. */
export function around(text: string | undefined): { before: string; after: string } {
  const lines = (text ?? '').split('\n')
  const [start, end] = firstTable(lines) ?? [lines.length, lines.length]
  return { before: lines.slice(0, start).join('\n').trim(), after: lines.slice(end).join('\n').trim() }
}

/** Splits at pipes that are not escaped, and takes the escape away. */
function cells(row: string): string[] {
  return row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'))
}

/** The entries of the first list in a text; a wrapped entry is one line again. */
export function bullets(text: string | undefined): string[] {
  const out: string[] = []
  for (const line of (text ?? '').split('\n')) {
    if (/^- /.test(line)) out.push(line.slice(2).trim())
    else if (/^ {2}\S/.test(line) && out.length > 0) out[out.length - 1] += ` ${line.trim()}`
    else if (line.trim() !== '' && out.length > 0) break
  }
  return out
}

/** The first paragraph as one line, headings skipped. */
export function firstParagraph(text: string): string {
  const paragraph = text.split(/\n\s*\n/).map(part => part.trim()).find(part => part !== '' && !part.startsWith('#'))
  return (paragraph ?? '').replace(/\s*\n\s*/g, ' ')
}

/** `` `code` `` without its backticks, when the whole text is one. */
export function plain(text: string | undefined): string {
  return /^`[^`]*`$/.test(text ?? '') ? text!.slice(1, -1) : text ?? ''
}

export interface Link { text: string; to: string }

export function links(text: string): Link[] {
  return [...text.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)].map(match => ({ text: match[1]!, to: match[2]! }))
}
