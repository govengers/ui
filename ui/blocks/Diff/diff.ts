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
   * A part without an id is known by the lines around it.
   */
  id: string
  kind: 'changed' | 'removed' | 'added'
  title: string
  rows: readonly DiffRow[]
  /** The words that made way and those that came, place by place, when they are few enough for the list. */
  places?: readonly (readonly Segment[])[] | undefined
  note?: string | undefined
}

/** What a kind of change is called. */
export const kindKeys = { changed: 'ui.diffReworded', removed: 'ui.diffRemoved', added: 'ui.diffAdded' } as const

/** More comparisons than this are not worth the wait: what stands between the equal ends counts as rewritten. */
const most = 9_000_000

/** The pairs of equal things in both lists, in order: the longest common subsequence. */
export function matches(a: readonly string[], b: readonly string[]): [number, number][] {
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1
  let tail = 0
  while (tail < a.length - start && tail < b.length - start && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1
  const pairs: [number, number][] = Array.from({ length: start }, (_, at) => [at, at])
  const [rows, columns] = [a.length - start - tail, b.length - start - tail]
  if (rows > 0 && columns > 0 && rows * columns <= most) {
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
  return calm(raw)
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

/** Where a text changed: at each place the old words, the new ones, or both. */
function placesOf(words: readonly Segment[]): Segment[][] {
  const places: Segment[][] = []
  words.forEach(({ kind, text }, at) => {
    if (kind === 'same') return
    const word = { kind, text: text.trim() }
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

/** What stands around a change: the nearest `wide` rows with words, up and down, in their older wording. */
function around(rows: readonly DiffRow[], group: readonly DiffRow[], wide: number): string {
  const said = (from: number, by: 1 | -1): string[] => {
    const texts: string[] = []
    for (let at = from; at >= 0 && at < rows.length && texts.length < wide; at += by) {
      const text = (rows[at]!.before ?? rows[at]!.after)!.text.trim()
      if (text !== '') texts.push(text)
    }
    return texts
  }
  return [...said(group[0]!.index - 1, -1), '\u0003', ...said(group.at(-1)!.index + 1, 1)].join('\u0002')
}

/** Further than this nobody looks for what tells two equal changes apart. */
const widest = 64

/**
 * The names of the changes. A page keeps them for "I have looked at this", so a name never passes from one
 * change to another: where the same edit stands in several places, what is around it is read until each
 * place is told apart, and when one of them goes, the others count as new rather than as looked at.
 */
function idsOf(rows: readonly DiffRow[], groups: readonly (readonly DiffRow[])[]): string[] {
  const own = groups.map((group) => {
    const part = group[0]!.after?.id ?? group[0]!.before?.id
    return { part, said: group.map((row) => `${row.before?.text ?? '\u0000'}\u0001${row.after?.text ?? '\u0000'}`).join('\u0002') }
  })
  const ids = own.map(({ part, said }) => (part === undefined ? '' : `${part}~${signOf(said)}`))
  const twins = (names: readonly string[]): Map<string, number[]> => {
    const places = new Map<string, number[]>()
    names.forEach((name, at) => places.set(name, [...(places.get(name) ?? []), at]))
    return places
  }
  let open = own.flatMap(({ part }, at) => (part === undefined ? [at] : []))
  for (let wide = 1; open.length > 0 && wide <= widest; wide *= 4) {
    for (const at of open) ids[at] = signOf(`${own[at]!.said}\u0004${around(rows, groups[at]!, wide)}`)
    open = [...twins(open.map((at) => ids[at]!)).values()].filter(({ length }) => length > 1).flatMap((same) => same.map((place) => open[place]!))
  }
  for (const [id, places] of twins(ids)) if (places.length > 1) places.forEach((at, nth) => { ids[at] = `${id}~${nth + 1}of${places.length}` })
  return ids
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
    const said = places.length > 0 && places.length <= few && places.flat().every(({ text }) => text.length <= short)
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

/** Paragraphs of a plain text, or its lines. */
export function blocksOf(text: string | readonly DiffBlock[], lines: boolean): readonly DiffBlock[] {
  if (typeof text !== 'string') return text
  if (text === '') return []
  const parts = lines ? text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n') : text.trim().split(/\n\s*\n/)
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
