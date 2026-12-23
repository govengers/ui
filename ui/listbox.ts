// What every list driven from a text field shares (CommandPalette, MarkdownEditor's mentions,
// Combobox): the active option under the keys, the match of typed text, the marked words.

/**
 * The active option after a key. Arrows wrap, Home and End jump, options that are not `enabled`
 * are skipped. An arrow answers -1 when no option is enabled; undefined is a key that is not the list's.
 */
export function moveActive(active: number, count: number, key: string, enabled: (index: number) => boolean = () => true): number | undefined {
  let start: number
  let step = 1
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

/** Text as it is compared: lower case, no accents (Latin, Greek, Cyrillic), ß as ss. For matching, never for display. */
export function fold(text: string): string {
  // Only the combining marks of those scripts: in others a mark tells one word from another.
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss')
}

/** The options whose label and hint hold every typed word, folded; labels that start with the text come first, else the order stays. */
export function matchOptions<Option extends { label: string; hint?: string | undefined }>(options: readonly Option[], text: string): Option[] {
  const words = fold(text).split(/\s+/).filter(Boolean)
  const typed = words.join(' ')
  const first: Option[] = []
  const rest: Option[] = []
  for (const option of options) {
    const label = fold(option.label)
    const haystack = `${label} ${fold(option.hint ?? '')}`
    if (!words.every((word) => haystack.includes(word))) continue
    if (label.startsWith(typed)) first.push(option)
    else rest.push(option)
  }
  return [...first, ...rest]
}

/**
 * The label in runs, `match` on every case-insensitive occurrence of each typed word; overlapping
 * occurrences merge into one run. Text, never HTML: render the runs as text nodes.
 */
export function highlight(label: string, query: string): { text: string; match: boolean }[] {
  const marked = new Array<boolean>(label.length).fill(false)
  for (const word of query.split(/\s+/).filter(Boolean)) {
    const pattern = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
    // A search from every position, so overlapping hits count ("aa" marks all of "aaa"); `at` only
    // grows, so the loop ends whatever index the engine answers.
    for (let at = 0; at < label.length; at++) {
      pattern.lastIndex = at
      const hit = pattern.exec(label)
      if (hit === null) break
      marked.fill(true, hit.index, hit.index + hit[0].length)
      at = Math.max(at, hit.index)
    }
  }
  const runs: { text: string; match: boolean }[] = []
  for (let start = 0, end = 0; start < label.length; start = end) {
    while (end < label.length && marked[end] === marked[start]) end++
    runs.push({ text: label.slice(start, end), match: marked[start] === true })
  }
  return runs
}
