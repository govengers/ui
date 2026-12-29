// What differs between two texts, without a DOM: first which parts belong together, then which words in
// them are new. Parts with an `id` are found by it, so that a clause that was rewritten stays itself;
// the others by what they say.

/** A part of a text: a heading, a paragraph, a line. */
export interface DiffBlock {
  /** The same part has the same id in both versions. Without one it is found by its words. */
  id?: string | undefined
  text: string
  /** What stands in the list of changes for it: "2 Rent". It holds for the parts after it, too. */
  title?: string | undefined
  heading?: boolean | undefined
  /** What its change comes to, under its name in the list: "+736.00 a month". */
  note?: string | undefined
}

export interface Segment { kind: 'same' | 'removed' | 'added'; text: string }

/** Two parts side by side; one of them is missing where something was removed or added. */
export interface DiffRow {
  /** Its place among the rows. */
  index: number
  kind: 'same' | 'changed' | 'removed' | 'added'
  before?: DiffBlock | undefined
  after?: DiffBlock | undefined
  /** The place in its version, counted from 1. */
  beforeLine?: number | undefined
  afterLine?: number | undefined
  /** Of a changed row: both texts in one. */
  words?: readonly Segment[] | undefined
  title?: string | undefined
}

/** Rows that changed together. */
export interface DiffChange {
  /**
   * The part and what it says: another wording of the same part is another change, and nobody has seen it yet.
   * A part without an id is known by its place in the older text.
   */
  id: string
  kind: 'changed' | 'removed' | 'added'
  title: string
  rows: readonly DiffRow[]
  /** The words that made way and those that came, place by place, when the places are few enough for the list. Of many words the first ones, with an ellipsis. */
  places?: readonly (readonly Segment[])[] | undefined
  note?: string | undefined
}

/** What a kind of change is called. */
export const kindKeys = { changed: 'ui.diffReworded', removed: 'ui.diffRemoved', added: 'ui.diffAdded' } as const

/** More comparisons than this are not worth the wait: then what is there once in both is found first. */
const most = 9_000_000

/** What is there once in both lists, as far as it stands in the same order (patience): between these a long text falls into short pieces. */
function anchors(a: readonly string[], b: readonly string[]): [number, number][] {
  const once = (list: readonly string[]): Map<string, number> => {
    const places = new Map<string, number>()
    list.forEach((each, at) => places.set(each, places.has(each) ? -1 : at))
    return places
  }
  const there = once(b)
  interface Pair { x: number; y: number; under: Pair | undefined }
  const piles: Pair[] = []
  for (const [each, x] of once(a)) {
    const y = there.get(each) ?? -1
    if (x < 0 || y < 0) continue
    let [low, high] = [0, piles.length]
    while (low < high) {
      const middle = (low + high) >> 1
      if (piles[middle]!.y < y) low = middle + 1
      else high = middle
    }
    piles[low] = { x, y, under: piles[low - 1] }
  }
  const pairs: [number, number][] = []
  for (let pair = piles.at(-1); pair; pair = pair.under) pairs.push([pair.x, pair.y])
  return pairs.reverse()
}

/** The pairs of equal things in both lists, in order: the longest common subsequence. */
export function matches(a: readonly string[], b: readonly string[]): [number, number][] {
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1
  let tail = 0
  while (tail < a.length - start && tail < b.length - start && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1
  const pairs: [number, number][] = Array.from({ length: start }, (_, at) => [at, at])
  const [rows, columns] = [a.length - start - tail, b.length - start - tail]
  if (rows * columns > most) {
    const found = anchors(a.slice(start, start + rows), b.slice(start, start + columns))
    let [i, j] = [0, 0]
    // Without one there is nothing to hold on to: all of it counts as rewritten.
    for (const [x, y] of found.length > 0 ? [...found, [rows, columns] as const] : []) {
      for (const [p, q] of matches(a.slice(start + i, start + x), b.slice(start + j, start + y))) pairs.push([start + i + p, start + j + q])
      if (x < rows) pairs.push([start + x, start + y])
      ;[i, j] = [x + 1, y + 1]
    }
  } else if (rows > 0 && columns > 0) {
    const width = columns + 1
    const length = new Uint32Array((rows + 1) * width)
    for (let i = rows - 1; i >= 0; i -= 1) {
      for (let j = columns - 1; j >= 0; j -= 1) {
        length[i * width + j] = a[start + i] === b[start + j] ? length[(i + 1) * width + j + 1]! + 1 : Math.max(length[(i + 1) * width + j]!, length[i * width + j + 1]!)
      }
    }
    for (let i = 0, j = 0; i < rows && j < columns;) {
      if (a[start + i] === b[start + j]) pairs.push([start + i++, start + j++])
      else if (length[(i + 1) * width + j]! >= length[i * width + j + 1]!) i += 1
      else j += 1
    }
  }
  for (let at = tail; at > 0; at -= 1) pairs.push([a.length - at, b.length - at])
  return pairs
}

/**
 * Words, numbers with their dots and commas ("18,400.00"), spaces, and every other sign by itself. A script
 * that puts no spaces between its words goes letter by letter, or a sentence would be one word.
 */
const spaced = /\s+|[\p{L}\p{M}\p{N}_]+(?:[.,:'’-][\p{L}\p{M}\p{N}_]+)*|[^\s]/gu
const dense = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]\p{M}*/u
const letters = new RegExp(`(${dense.source})`, 'u')
const tokens = (text: string): string[] => (text.match(spaced) ?? []).flatMap((word) => (dense.test(word) ? word.split(letters).filter(Boolean) : word))
const wordy = (text: string): boolean => /[\p{L}\p{N}]/u.test(text)

/** Both texts as one: what stayed, what was removed, what was added; a removed word stands before the new one. */
export function diffWords(before: string, after: string): Segment[] {
  const [a, b] = [tokens(before), tokens(after)]
  const raw: Segment[] = []
  const push = (kind: Segment['kind'], text: string): void => {
    const last = raw.at(-1)
    if (text === '') return
    if (last?.kind === kind) last.text += text
    else raw.push({ kind, text })
  }
  let [i, j] = [0, 0]
  for (const [x, y] of [...matches(a, b), [a.length, b.length] as const]) {
    push('removed', a.slice(i, x).join(''))
    push('added', b.slice(j, y).join(''))
    if (x < a.length) push('same', a[x]!)
    ;[i, j] = [x + 1, y + 1]
  }
  return whole(calm(raw))
}

/** A space or a comma that happens to be equal between two new words belongs to the change: one mark, not five. */
function calm(segments: readonly Segment[]): Segment[] {
  const out: Segment[] = []
  let [removed, added] = ['', '']
  const flush = (): void => {
    if (removed !== '') out.push({ kind: 'removed', text: removed })
    if (added !== '') out.push({ kind: 'added', text: added })
    ;[removed, added] = ['', '']
  }
  segments.forEach((segment, at) => {
    if (segment.kind === 'removed') removed += segment.text
    else if (segment.kind === 'added') added += segment.text
    else if ((removed !== '' || added !== '') && !wordy(segment.text) && at < segments.length - 1 && removed !== '' && added !== '' && twoSided(segments, at)) {
      removed += segment.text
      added += segment.text
    } else {
      flush()
      const last = out.at(-1)
      if (last?.kind === 'same') last.text += segment.text
      else out.push({ ...segment })
    }
  })
  flush()
  return out
}
/** A sentence takes its own full stop along, not that of the one before: "The rest is due." came in, not ". The rest is due". */
function whole(segments: Segment[]): Segment[] {
  segments.forEach((change, at) => {
    const [before, after] = [segments[at - 1], segments[at + 1]]
    if (change.kind === 'same' || before?.kind !== 'same' || after?.kind !== 'same' || !wordy(change.text)) return
    for (;;) {
      const sign = String.fromCodePoint(change.text.codePointAt(0)!)
      // Something equal stays between this change and the next one.
      if (wordy(sign) || !after.text.startsWith(sign) || (after.text === sign && at + 2 < segments.length)) return
      before.text += sign
      change.text = change.text.slice(sign.length) + sign
      after.text = after.text.slice(sign.length)
    }
  })
  return segments.filter(({ text }) => text !== '')
}
/** After the gap both sides go on changing. */
const twoSided = (segments: readonly Segment[], at: number): boolean => segments[at + 1]?.kind === 'removed' && segments[at + 2]?.kind === 'added'

/** How much of two texts is the same, 0 to 1, by their words. */
export function likeness(before: string, after: string): number {
  const [a, b] = [before, after].map((text) => tokens(text).filter(wordy))
  if (a!.length + b!.length === 0) return 1
  return (2 * matches(a!, b!).length) / (a!.length + b!.length)
}

/** From here on two parts without ids are one that was rewritten, not two different ones. */
const alike = 0.45

/** The rows of two versions, in the order of reading. */
export function rowsOf(before: readonly DiffBlock[], after: readonly DiffBlock[]): DiffRow[] {
  const key = (block: DiffBlock): string => (block.id === undefined ? `text ${block.text.trim()}` : `id ${block.id}`)
  const rows: DiffRow[] = []
  let [title, i, j] = [undefined as string | undefined, 0, 0]
  const add = (x: number | undefined, y: number | undefined): void => {
    const [old, now] = [x === undefined ? undefined : before[x], y === undefined ? undefined : after[y]]
    title = now?.title ?? old?.title ?? title
    const kind = old === undefined ? 'added' : now === undefined ? 'removed' : old.text === now.text ? 'same' : 'changed'
    rows.push({
      index: rows.length, kind, before: old, after: now, title,
      beforeLine: x === undefined ? undefined : x + 1, afterLine: y === undefined ? undefined : y + 1,
      ...(kind === 'changed' ? { words: diffWords(old!.text, now!.text) } : {}),
    })
  }
  for (const [x, y] of [...matches(before.map(key), after.map(key)), [before.length, after.length] as const]) {
    for (const [old, now] of pairs(before, after, [i, x], [j, y])) add(old, now)
    if (x < before.length) add(x, y)
    ;[i, j] = [x + 1, y + 1]
  }
  return rows
}

/** What stands between two equal parts: rewritten ones beside each other, the rest first out, then in. */
function pairs(before: readonly DiffBlock[], after: readonly DiffBlock[], [i, x]: readonly [number, number], [j, y]: readonly [number, number]): [number | undefined, number | undefined][] {
  const out: [number | undefined, number | undefined][] = []
  let next = j
  for (let at = i; at < x; at += 1) {
    const old = before[at]!
    let match: number | undefined
    // A part with an id would have been found by it.
    if (old.id === undefined && (x - i) * (y - j) < 10_000) {
      for (let to = next; to < y && match === undefined; to += 1) if (after[to]!.id === undefined && old.text.trim() !== '' && likeness(old.text, after[to]!.text) >= alike) match = to
    }
    if (match === undefined) out.push([at, undefined])
    else {
      for (; next < match; next += 1) out.push([undefined, next])
      out.push([at, match])
      next = match + 1
    }
  }
  for (; next < y; next += 1) out.push([undefined, next])
  return out
}

/** What the list says in full: this many places of a change, each no longer than that. */
const few = 3
const short = 40

/** As much of it as one line of the list holds, by whole words where there are any. */
const brief = (text: string): string => (text.length <= short ? text : `${text.slice(0, short).replace(/\s+\S*$/, '')}…`)
/** Where a text changed: at each place the old words, the new ones, or both. */
function placesOf(words: readonly Segment[]): Segment[][] {
  const places: Segment[][] = []
  words.forEach(({ kind, text }, at) => {
    if (kind === 'same') return
    const word = { kind, text: brief(text.trim()) }
    if (at > 0 && words[at - 1]!.kind !== 'same') places.at(-1)!.push(word)
    else places.push([word])
  })
  return places
}

/** A short sign of a text: the same for the same words, another one for others (cyrb53). */
function signOf(text: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57]
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/**
 * The names of the changes. A page keeps them for "I have looked at this", so a name never passes from one
 * change to another. A part without an id is known by its place in the older text, which stays while the
 * newer one is worked on: the same edit in another place is another change.
 */
function idsOf(rows: readonly DiffRow[], groups: readonly (readonly DiffRow[])[]): string[] {
  let [at, line] = [0, 0]
  const taken = new Map<string, number>()
  return groups.map((group) => {
    const first = group[0]!
    for (; at < first.index; at += 1) line = rows[at]!.beforeLine ?? line
    const own = first.after?.id ?? first.before?.id
    // What came in has no place of its own in the older text: moved behind another clause it is another change.
    const part = first.before ? own ?? `line ${first.beforeLine}` : `${own ?? 'line'} after ${line}`
    const id = `${part}~${signOf(group.map((row) => `${row.before?.text ?? '\u0000'}\u0001${row.after?.text ?? '\u0000'}`).join('\u0002'))}`
    // The same paragraph came in twice at one place, under two titles.
    const nth = (taken.get(id) ?? 0) + 1
    taken.set(id, nth)
    return nth === 1 ? id : `${id}~${nth}`
  })
}

/** The changes: rows after each other that differ, as far as they stand under the same title. */
export function changesOf(rows: readonly DiffRow[], nameOf: (row: DiffRow) => string): DiffChange[] {
  const groups: DiffRow[][] = []
  for (const row of rows) {
    const last = groups.at(-1)
    if (row.kind === 'same') continue
    if (last && last.at(-1)!.index === row.index - 1 && last[0]!.title === row.title) last.push(row)
    else groups.push([row])
  }
  const ids = idsOf(rows, groups)
  return groups.map((group, at) => {
    const kinds = new Set(group.map((row) => row.kind))
    const kind = kinds.size === 1 && !kinds.has('changed') ? (group[0]!.kind as 'removed' | 'added') : 'changed'
    const places = kinds.size === 1 && kind === 'changed' ? group.flatMap((row) => placesOf(row.words ?? [])) : []
    const said = places.length > 0 && places.length <= few
    const first = group[0]!
    const note = group.map((row) => row.after?.note ?? row.before?.note).find((text) => text !== undefined)
    return {
      id: ids[at]!,
      kind, title: first.title ?? nameOf(first), rows: group,
      ...(said ? { places } : {}), ...(note === undefined ? {} : { note }),
    }
  })
}

/** A change as a quote, for the reason of a No or a mail: its name, the old words after a minus, the new ones after a plus. */
export function quoteOf(change: DiffChange): string {
  const lines = (sign: string, text: string | undefined): string[] => (text === undefined ? [] : text.split('\n').map((line) => `> ${sign} ${line}`))
  // The heading of a clause that came or went is its name, and stands there already. A paragraph never does:
  // a short one is its own title.
  const named = (row: DiffRow): boolean => row.kind !== 'changed' && (row.after ?? row.before)!.heading === true && (row.after ?? row.before)!.text === change.title
  return [change.title, ...change.rows.filter((row) => !named(row)).flatMap((row) => [...lines('−', row.before?.text), ...lines('+', row.after?.text)])].join('\n')
}

/** Paragraphs of a plain text, or its lines. The line break at its very end is no line of its own, unless `last` says so. */
export function blocksOf(text: string | readonly DiffBlock[], lines: boolean, last = false): readonly DiffBlock[] {
  if (typeof text !== 'string') return text
  if (text === '') return []
  const parts = lines ? text.replace(/\r\n?/g, '\n').replace(last ? /$^/ : /\n$/, '').split('\n') : text.trim().split(/\n\s*\n/)
  return parts.map((part) => ({ text: part }))
}

export type DiffPart = { kind: 'change'; change: DiffChange; at: number } | { kind: 'same'; rows: readonly DiffRow[]; folded: readonly DiffRow[]; tail: readonly DiffRow[] }

/** The text as it is drawn: changes, and between them what stayed, of which only `context` rows beside a change are shown. */
export function partsOf(rows: readonly DiffRow[], changes: readonly DiffChange[], context: number): DiffPart[] {
  const parts: DiffPart[] = []
  let from = 0
  const same = (to: number, last: boolean): void => {
    const quiet = rows.slice(from, to)
    if (quiet.length === 0) return
    const head = from === 0 ? 0 : context
    const foot = last ? 0 : context
    // A fold that hides one row takes as much room as the row.
    if (quiet.length <= head + foot + 1) parts.push({ kind: 'same', rows: quiet, folded: [], tail: [] })
    else parts.push({ kind: 'same', rows: quiet.slice(0, head), folded: quiet.slice(head, quiet.length - foot), tail: quiet.slice(quiet.length - foot) })
  }
  changes.forEach((change, at) => {
    same(change.rows[0]!.index, false)
    parts.push({ kind: 'change', change, at })
    from = change.rows.at(-1)!.index + 1
  })
  same(rows.length, true)
  return parts
}
