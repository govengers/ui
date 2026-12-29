// What every list to choose from shares (Select, Combobox, TokenField, ValuePicker, CommandPalette,
// the mentions of MarkdownEditor): what an option is, the active one under the keys, the match of
// typed text, the marked words, the groups.
import type { IconName } from './Icon/icons'

/**
 * The active option after a key. Arrows wrap, Home and End jump, options that are not `enabled`
 * are skipped. With `page`, Page up and Page down go on by so many and stop at the ends. An arrow
 * answers -1 when no option is enabled; undefined is a key that is not the list's.
 */
export function moveActive(active: number, count: number, key: string, enabled: (index: number) => boolean = () => true, page = 0): number | undefined {
  // Not a place in a list, NaN say, is none: a loop that counts from there never ends.
  if (!Number.isInteger(active)) active = -1
  if (!Number.isInteger(count)) count = 0
  let start: number
  let step = 1
  if (page > 0 && (key === 'PageDown' || key === 'PageUp')) return nextPage(active, count, Math.ceil(page) * (key === 'PageDown' ? 1 : -1), enabled)
  switch (key) {
    case 'ArrowDown': start = active < 0 ? 0 : active + 1; break
    case 'ArrowUp': start = active < 0 ? count - 1 : active - 1; step = -1; break
    case 'Home': start = 0; break
    case 'End': start = count - 1; step = -1; break
    default: return undefined
  }
  for (let tried = 0; tried < count; tried++) {
    const index = (start + step * tried + count) % count
    if (enabled(index)) return index
  }
  return key === 'ArrowDown' || key === 'ArrowUp' ? -1 : undefined
}

/** Where the page ends, else the nearest one on the way there, else the next one behind it; at the end of the list it stays. */
function nextPage(active: number, count: number, by: number, enabled: (index: number) => boolean): number | undefined {
  if (count === 0) return undefined
  const step = Math.sign(by)
  // The list may have become shorter than the place it was left at.
  const from = Math.min(count - 1, Math.max(0, active))
  const end = Math.min(count - 1, Math.max(0, from + by))
  for (let index = end; index !== from; index -= step) if (enabled(index)) return index
  for (let index = end + step; index >= 0 && index < count; index += step) if (enabled(index)) return index
  return enabled(from) ? from : undefined
}

/** Letters of names that are no letter with a mark, as somebody types them whose keyboard has none of them. */
const typedAs: Record<string, string> = { ß: 'ss', ı: 'i', ł: 'l', ø: 'o', đ: 'd', æ: 'ae', œ: 'oe', ς: 'σ' }
/**
 * Text as it is compared: lower case, no accents (Latin, Greek, Cyrillic), ß as ss, ı ł ø đ æ œ as they are typed
 * without them, one sigma. For matching, never for display.
 */
export function fold(text: string): string {
  // Only the combining marks of those scripts: in others a mark tells one word from another.
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ßıłøđæœς]/g, (letter) => typedAs[letter]!)
}
/** A whole name as it is compared with another one: folded, with one space between its words. */
export const foldName = (text: string): string => fold(text).trim().replace(/\s+/g, ' ')

/** The options whose label and hint hold every typed word, folded; the label that is the text comes first, then those that start with it, else the order stays. */
export function matchOptions<Option extends { label: string; hint?: string | undefined }>(options: readonly Option[], text: string): Option[] {
  const words = fold(text).split(/\s+/).filter(Boolean)
  const typed = words.join(' ')
  const named: Option[] = []
  const first: Option[] = []
  const rest: Option[] = []
  for (const option of options) {
    const label = foldName(option.label)
    const haystack = `${label} ${fold(option.hint ?? '')}`
    if (!words.every((word) => haystack.includes(word))) continue
    if (typed !== '' && label === typed) named.push(option)
    else if (label.startsWith(typed)) first.push(option)
    else rest.push(option)
  }
  return [...named, ...first, ...rest]
}

/** One thing to choose, for Select, Combobox, TokenField and ValuePicker alike. */
export interface ListOption {
  value: string | number
  label: string
  /** Muted at the end of the row, and matched too: a town, a number, a date. */
  hint?: string | undefined
  /** Behind the hint, never broken: what it costs. On a phone the hint then stands under the label, and this alone at the end. */
  detail?: string | undefined
  /** A second line under the label: what it means, or why it cannot be chosen. */
  note?: string | undefined
  icon?: IconName | undefined
  /** Colours the icon, for a state. */
  tone?: 'info' | 'success' | 'warning' | 'danger' | undefined
  /** A person instead of an icon: the address of the picture, or `true` for the initials. */
  avatar?: string | boolean | undefined
  /** Options of one group stand together under this heading, the groups in the order they first appear. */
  group?: string | undefined
  disabled?: boolean | undefined
}

/** The options by group, those without one first, each with its place in the whole list; read out flat, they are in the order they are drawn. */
export function grouped<Option extends object>(options: readonly Option[]): { name: string | undefined; rows: { option: Option; index: number }[] }[] {
  const groups = new Map<string | undefined, Option[]>([[undefined, []]])
  for (const option of options) {
    const group = (option as { group?: string | undefined }).group || undefined
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group)!.push(option)
  }
  let index = 0
  return [...groups].filter(([, rows]) => rows.length > 0).map(([name, rows]) => ({ name, rows: rows.map((option) => ({ option, index: index++ })) }))
}

/**
 * The option that typed letters jump to in a list without a text field, or -1: the next label that
 * starts with them after `active`, around the end. The same letter again goes on to the next one.
 */
export function typeAhead(labels: readonly string[], typed: string, active: number, enabled: (index: number) => boolean = () => true): number {
  if (!typed.trim()) return -1
  // As pressed: when compared, some letters are two.
  const pressed = [...typed].map(fold)
  const repeated = pressed.every((letter) => letter === pressed[0])
  const looked = repeated ? pressed[0]! : fold(typed)
  // More letters of a word may still mean the option they already found.
  const start = repeated ? active + 1 : Math.max(0, active)
  for (let step = 0; step < labels.length; step++) {
    const index = (start + step) % labels.length
    if (enabled(index) && fold(labels[index]!).startsWith(looked)) return index
  }
  return -1
}

/** Letters as they are seen, with the marks that stand on them; without Intl.Segmenter (Firefox before 125) by their code points. */
const graphemes = (text: string): string[] => (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment) : [...text])

/**
 * The label in runs, `match` on every occurrence of each typed word, compared like `matchOptions`
 * does (`fold`), so what was found is what is marked; overlapping occurrences merge into one run.
 * A single letter beside other words is marked where it stands alone, if it does: "rev D" marks no d of "drawings".
 * Text, never HTML: render the runs as text nodes.
 */
export function highlight(label: string, query: string): { text: string; match: boolean }[] {
  // Folding changes lengths (ß is ss, a mark goes): each folded letter remembers where it stood.
  const letters = graphemes(label)
  let folded = ''
  const from: number[] = []
  letters.forEach((letter, index) => {
    const plain = fold(letter)
    folded += plain
    for (let unit = 0; unit < plain.length; unit++) from.push(index)
  })
  const marked = new Array<boolean>(letters.length).fill(false)
  const words = fold(query).split(/\s+/).filter(Boolean)
  const alone = (at: number): boolean => !/[\p{L}\p{N}]/u.test(`${folded[at - 1] ?? ''}${folded[at + 1] ?? ''}`)
  for (const word of words) {
    // A search from every position, so overlapping hits count ("aa" marks all of "aaa").
    const hits: number[] = []
    for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + 1)) hits.push(at)
    const single = /^[\p{L}\p{N}]$/u.test(word) && words.some((other) => other.length > 1)
    for (const at of single ? hits.filter(alone) : hits) marked.fill(true, from[at]!, from[at + word.length - 1]! + 1)
  }
  const runs: { text: string; match: boolean }[] = []
  for (let start = 0, end = 0; start < letters.length; start = end) {
    while (end < letters.length && marked[end] === marked[start]) end++
    runs.push({ text: letters.slice(start, end).join(''), match: marked[start] === true })
  }
  return runs
}
