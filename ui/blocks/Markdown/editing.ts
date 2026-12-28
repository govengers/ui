// The text logic of MarkdownEditor: toolbar formats, lists that go on, the @ mention under the caret,
// the place a picture will take. Every edit is a Replacement (one range of the old text and the new selection), so
// the editor can apply it through the textarea's own undo history.

export type Format = 'bold' | 'italic' | 'code' | 'link' | 'heading' | 'quote' | 'bullets' | 'numbers' | 'tasks'

/** Replace `from..to` of the text with `insert`, then select `start..end` of the new text. */
export interface Replacement {
  from: number
  to: number
  insert: string
  start: number
  end: number
}

export function applyReplacement(text: string, edit: Replacement): string {
  return text.slice(0, edit.from) + edit.insert + text.slice(edit.to)
}

const marks: Partial<Record<Format, string>> = { bold: '**', italic: '_', code: '`' }
const prefixes: Partial<Record<Format, (index: number) => string>> = {
  heading: () => '## ',
  quote: () => '> ',
  bullets: () => '- ',
  numbers: (index) => `${index + 1}. `,
  tasks: () => '- [ ] ',
}
const anyPrefix: Partial<Record<Format, RegExp>> = {
  heading: /^#{1,6} /,
  quote: /^> ?/,
  bullets: /^[-*+] (?!\[[ xX]\] )/,
  numbers: /^\d+[.)] /,
  tasks: /^[-*+] \[[ xX]\] /,
}

/** The edit a toolbar button makes on the selection `start..end`. */
export function format(text: string, start: number, end: number, kind: Format): Replacement {
  const selected = text.slice(start, end)
  if (kind === 'link') {
    const label = selected || 'link'
    const insert = `[${label}](https://)`
    const url = start + label.length + 3
    return { from: start, to: end, insert, start: url, end: url + 'https://'.length }
  }
  if (kind === 'code' && selected.includes('\n')) {
    const insert = `\`\`\`\n${selected}\n\`\`\``
    return { from: start, to: end, insert, start: start + 4, end: start + 4 + selected.length }
  }
  const mark = marks[kind]
  if (mark !== undefined) return wrap(text, start, end, mark)
  return prefixLines(text, start, end, kind)
}

/** The marked stretch of one line the caret stands in or touches, its marks included. */
function stretch(text: string, at: number, mark: string): { from: number; to: number } | undefined {
  const start = text.lastIndexOf('\n', at - 1) + 1
  const end = text.indexOf('\n', at)
  const line = text.slice(start, end < 0 ? text.length : end)
  const m = mark.replace(/\*/g, '\\*')
  // As the parser reads it: `_` marks whole words, so `invoice_line_id` has nothing in it to take away.
  const [open, close] = mark === '_' ? ['(?<![\\p{L}\\p{N}_])', '(?![\\p{L}\\p{N}_])'] : ['', '']
  for (const match of line.matchAll(new RegExp(`${open}${m}(?=\\S)(.+?)(?<=\\S)${m}${close}`, 'gu'))) {
    const from = start + match.index
    const to = from + match[0].length
    if (at >= from && at <= to) return { from, to }
  }
  return undefined
}

interface Part { from: number; to: number }

/** The marked stretch a part of one line lies in, also with other marks around the part: `_**both**_`. */
function around(text: string, { from, to }: Part, mark: string): Part | undefined {
  const within = stretch(text, from, mark)
  if (within && to <= within.to) return within
  const other = ['**', '*', '_'].find((each) => each !== mark && to - from > 2 * each.length && text.startsWith(each, from) && text.endsWith(each, to))
  return other === undefined ? undefined : around(text, { from: from + other.length, to: to - other.length }, mark)
}

/** What stands in front of the words of a line: its indent, its dot, its box. */
const lead = /^(?:\s|>|#{1,6}\s|[-*+]\s|\d+[.)]\s|\[[ xX]\]\s)*/

/** The words of each line of the selection: a mark that takes in a space, a dot or the end of a line is none to the parser. */
function wordsIn(text: string, start: number, end: number): Part[] {
  let from = text.lastIndexOf('\n', start - 1) + 1
  return text.slice(from, end).split('\n').flatMap((line) => {
    const words = Math.max(from + lead.exec(line)![0].length, start)
    const to = from + line.trimEnd().length
    from += line.length + 1
    const first = words + /^\s*/.exec(text.slice(words, Math.max(words, to)))![0].length
    return first < to ? [{ from: first, to }] : []
  })
}

/** The caret stands between two marks with nothing in them yet. */
const between = (text: string, at: number, mark: string): boolean => {
  const n = mark.length
  return at >= n && text.slice(at - n, at + n) === mark + mark && (n > 1 || (text[at - 2] !== mark && text[at + 1] !== mark))
}

/** Wraps the words of the selection, line by line, or the word at the caret, in a mark; takes the mark off where it is there already. */
function wrap(text: string, start: number, end: number, mark: string): Replacement {
  const n = mark.length
  if (start === end) {
    if (between(text, start, mark)) return { from: start - n, to: start + n, insert: '', start: start - n, end: start - n }
    const within = stretch(text, start, mark)
    if (within) return unwrap(text, within, { from: start, to: end }, n)
    const before = /[\p{L}\p{N}_]+$/u.exec(text.slice(0, start))?.[0].length ?? 0
    const after = /^[\p{L}\p{N}_]+/u.exec(text.slice(end))?.[0].length ?? 0
    // Between two words, or at the end of one, the person is about to type something new.
    if (before > 0 && after > 0) return { from: start - before, to: end + after, insert: mark + text.slice(start - before, end + after) + mark, start: start + n, end: start + n }
    return { from: start, to: end, insert: mark + mark, start: start + n, end: start + n }
  }
  const parts = wordsIn(text, start, end)
  const there = parts.map((part) => around(text, part, mark))
  if (parts.length === 0) return { from: start, to: start, insert: '', start, end }
  if (parts.length === 1 && there[0]) return unwrap(text, there[0], parts[0]!, n)
  const off = there.every((within) => within !== undefined)
  const { from } = there[0] ?? parts[0]!
  let [insert, at] = ['', from]
  for (const [index, part] of parts.entries()) {
    const within = there[index]
    const whole = within ?? part
    insert += text.slice(at, whole.from) + (off ? text.slice(whole.from + n, whole.to - n) : within ? text.slice(whole.from, whole.to) : mark + text.slice(part.from, part.to) + mark)
    at = whole.to
  }
  const inner = off ? 0 : n
  return { from, to: at, insert, start: from + inner, end: from + insert.length - inner }
}

/** Takes the marks of one stretch away; what is selected in it stays selected. */
function unwrap(text: string, within: Part, selected: Part, n: number): Replacement {
  const insert = text.slice(within.from + n, within.to - n)
  const shifted = (at: number): number => Math.min(Math.max(at - n, within.from), within.from + insert.length)
  return { ...within, insert, start: shifted(selected.from), end: shifted(selected.to) }
}

/** What is on at the selection: the buttons that show as pressed. */
export function formatsAt(text: string, start: number, end: number): Set<Format> {
  const found = new Set<Format>()
  for (const [kind, mark] of Object.entries(marks) as [Format, string][]) {
    const parts = wordsIn(text, start, end)
    if (start === end ? between(text, start, mark) || stretch(text, start, mark) : parts.length > 0 && parts.every((part) => around(text, part, mark))) found.add(kind)
  }
  const from = text.lastIndexOf('\n', start - 1) + 1
  const last = text.indexOf('\n', end)
  const lines = text.slice(from, last < 0 ? text.length : last).split('\n')
  for (const [kind, pattern] of Object.entries(anyPrefix) as [Format, RegExp][]) if (lines.every((line) => pattern.test(line.trimStart()))) found.add(kind)
  return found
}

const item = /^(\s*)(?:([-*+])|(\d+)([.)]))( +)(\[[ xX]\] +)?/

/** Enter in a list: the next item, numbers count up, a task starts open. In an empty item it ends the list. */
export function continueList(text: string, caret: number): Replacement | null {
  const from = text.lastIndexOf('\n', caret - 1) + 1
  const next = text.indexOf('\n', caret)
  const line = text.slice(from, next < 0 ? text.length : next)
  const match = item.exec(line)
  if (!match || caret < from + match[0].length) return null
  if (line.slice(match[0].length).trim() === '') return { from, to: from + line.length, insert: '', start: from, end: from }
  const [, indent = '', bullet, number, dot = '', gap = ' ', task] = match
  const insert = `\n${indent}${bullet ?? `${Number(number) + 1}${dot}`}${gap}${task ? '[ ] ' : ''}`
  return { from: caret, to: caret, insert, start: caret + insert.length, end: caret + insert.length }
}

/**
 * Tab in a list: one level deeper, under the item above; Shift+Tab one back. Null where there is
 * nothing to do: the key then does what it does everywhere, so nobody is caught in the field.
 */
export function indentList(text: string, start: number, end: number, back: boolean): Replacement | null {
  const from = text.lastIndexOf('\n', start - 1) + 1
  const last = text.indexOf('\n', Math.max(start, end - 1))
  const to = last < 0 ? text.length : last
  const lines = text.slice(from, to).split('\n')
  const first = item.exec(lines[0]!)
  if (!first) return null
  const indent = first[1]!.length
  const above = item.exec(text.slice(0, Math.max(0, from - 1)).split('\n').at(-1) ?? '')
  // A child stands under the first letter of its parent.
  const step = back ? Math.min(indent, 2 + (indent % 2)) : above && indent <= above[1]!.length ? above[0]!.length - (above[6]?.length ?? 0) - indent : 0
  if (step <= 0) return null
  const moved = lines.map((line) => (back ? line.replace(new RegExp(`^ {0,${step}}`), '') : ' '.repeat(step) + line))
  const insert = moved.join('\n')
  const shift = moved[0]!.length - lines[0]!.length
  return { from, to, insert, start: Math.max(from, start + shift), end: Math.max(from, end + insert.length - (to - from)) }
}

const lists: readonly Format[] = ['bullets', 'numbers', 'tasks']
const anyList = /^(?:[-*+]|\d+[.)]) (?:\[[ xX]\] )?/

/** Prefixes every line the selection touches behind its indent, or takes the prefix off when every line has it; one kind of list turns into another. */
function prefixLines(text: string, start: number, end: number, kind: Format): Replacement {
  const from = text.lastIndexOf('\n', start - 1) + 1
  const lineEnd = text.indexOf('\n', end > start && text[end - 1] === '\n' ? end - 1 : end)
  const to = lineEnd < 0 ? text.length : lineEnd
  const lines = text.slice(from, to).split('\n')
  const pattern = anyPrefix[kind] as RegExp
  const prefix = prefixes[kind] as (index: number) => string
  const remove = lines.every((line) => pattern.test(line.trimStart()))
  const changed = lines.map((line, index) => {
    const words = line.trimStart()
    return line.slice(0, line.length - words.length) + (remove ? words.replace(pattern, '') : prefix(index) + (lists.includes(kind) ? words.replace(anyList, '') : words))
  })
  const insert = changed.join('\n')
  // An empty selection keeps the caret on its text; a selection covers the changed lines.
  if (start === end) {
    const caret = Math.max(from, start + changed[0]!.length - lines[0]!.length)
    return { from, to, insert, start: caret, end: caret }
  }
  return { from, to, insert, start: from, end: from + insert.length }
}

/** The @ mention the caret is in: its `@` position and the text typed after it. */
export function mentionAt(text: string, caret: number): { start: number; query: string } | null {
  const match = /(^|\s)@([\p{L}\p{N}._-]*)$/u.exec(text.slice(0, caret))
  if (!match) return null
  return { start: caret - (match[2]?.length ?? 0) - 1, query: match[2] ?? '' }
}

/** Replaces the mention under the caret, also what of it stands behind the caret, with `@value` and puts the caret behind the space after it. */
export function completeMention(text: string, caret: number, value: string): Replacement | null {
  const mention = mentionAt(text, caret)
  if (!mention) return null
  const rest = text.slice(caret)
  // A dot at the end belongs to the sentence.
  const own = /^[\p{L}\p{N}_-]*(?:\.[\p{L}\p{N}_-]+)*/u.exec(rest)![0].length
  const next = rest[own] ?? ''
  const apart = !/\p{P}/u.test(next)
  const insert = `@${value}${apart && next !== ' ' ? ' ' : ''}`
  const after = mention.start + value.length + (apart ? 2 : 1)
  return { from: mention.start, to: caret + own, insert, start: after, end: after }
}

/** The markdown of an image; brackets in the name are dropped so the alt text cannot end early. */
export function imageMarkdown(name: string, url: string): string {
  return `![${name.replace(/[[\]]/g, '')}](${url.replace(/[\s()]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)})`
}

/** Something on a line of its own, put in at `at`; `apart` with an empty line around it, as a table after a list needs. */
export function ownLine(text: string, at: number, insert: string, apart = false): Replacement {
  const missing = (there: number): string => '\n'.repeat(Math.max(0, (apart ? 2 : 1) - there))
  const before = at === 0 ? '' : missing(/\n*$/.exec(text.slice(0, at))![0].length)
  const after = at === text.length ? '' : missing(/^\n*/.exec(text.slice(at))![0].length)
  const all = before + insert + after
  return { from: at, to: at, insert: all, start: at + all.length, end: at + all.length }
}

/** What somebody else wrote, as a quote to answer to: at the end, the caret under it. */
export function quoteMarkdown(text: string, said: string): Replacement {
  const lines = said.trim().split('\n').map((line) => (line.trim() === '' ? '>' : `> ${line}`)).join('\n')
  const start = text.trimEnd().length
  const insert = `${start === 0 ? '' : '\n\n'}${lines}\n\n`
  return { from: start, to: text.length, insert, start: start + insert.length, end: start + insert.length }
}

/** Where a place in the text stands after the text around it changed. */
export function placeAfter(at: number, before: string, after: string): number {
  let same = 0
  while (same < before.length && same < after.length && before[same] === after[same]) same += 1
  if (at <= same) return at
  let tail = 0
  while (tail < before.length - same && tail < after.length - same && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail += 1
  return at >= before.length - tail ? at + after.length - before.length : same
}
