// The end of a text that is still being written: what is open there is closed, and what has only just
// begun is held back, so that a reader never sees `**`, half an address or a heading out of a single `-`
// flash by. Only the last block is touched, and no more is guessed than its next letters can take back.

/** Where the last block begins, and the fence it is in. A finished code block ends one too. */
function lastBlock(source: string): { from: number; fence: string | undefined } {
  let [at, from, column, fence]: [number, number, number, string | undefined] = [0, 0, 0, undefined]
  for (const line of source.split('\n')) {
    const after = at + line.length + 1
    const [, lead = '', mark] = /^([\s>]*(?:(?:[-*+]|\d+[.)])\s+)*)(`{3,}|~{3,})/.exec(line) ?? []
    if (fence !== undefined) {
      // Set in by four and more it is a line of the code.
      if (mark !== undefined && lead.length <= column + 3 && mark[0] === fence[0] && mark.length >= fence.length && line.trimEnd().endsWith(mark)) [fence, from] = [undefined, after]
    } else if (mark !== undefined && !line.slice(lead.length + mark.length).includes('`')) [fence, column] = [mark, lead.length]
    else if (line.trim() === '' && after <= source.length) from = after
    at = after
  }
  return { from: Math.min(from, source.length), fence }
}

/** A line that is only a mark so far: a dot of a list, a `#`, the line under a heading, half a fence, an empty box; and the kind of a note without its words. */
const begun = /(^|\n)[\s>]*(?:(?:[-*+]|\d+[.)])\s+)*(?:[-*+>=]+|\d+[.)]?|#{1,6}|[-*+]\s+\[[ xX]?\]?|`{1,2}|~{1,2})[ \t]*$/
const kind = /(^|\n)[ \t>]*\[![a-zA-Z]*\]?$/
/** What is passed over whole: an escaped letter, the address of a link. */
const spans = /\\[^\n]|\]\([^)\n]*\)|https?:\/\/[^\s)]+|`+|\*+|_+|~+/g
const space = /^\s?$/
const sign = /^[\p{P}\p{S}]$/u

/** The marks that would have to stand at the end to close all that is open, and where a loose one begins. */
function open(text: string): { close: string; loose: number | undefined } {
  const stack: Open = []
  spans.lastIndex = 0
  for (let match = spans.exec(text); match; match = spans.exec(text)) {
    const [run] = match
    const mark = run[0]!
    const end = match.index + run.length
    if (mark === '`') {
      const closing = text.slice(end).search(new RegExp(`(?<!\`)${run}(?!\`)`))
      if (closing >= 0) spans.lastIndex = end + closing + run.length
      else if (end === text.length) return { close: marks(stack), loose: match.index }
      else return { close: run + marks(stack), loose: undefined }
      continue
    }
    if (!'*_~'.includes(mark)) continue
    const [before, after] = [text[match.index - 1] ?? '', text[end] ?? '']
    // As the parser decides it: a mark opens before a word and closes behind one. A single `~` is "about".
    const opens = run !== '~' && !space.test(after) && (!sign.test(after) || space.test(before) || sign.test(before)) && (space.test(before) || sign.test(before))
    let left = run.length
    if (!space.test(before)) {
      for (let at = last(stack, mark); at >= 0 && left > 0; at = last(stack, mark)) {
        stack.length = at + 1
        const taken = Math.min(left, stack[at]!.count)
        left -= taken
        stack[at]!.count -= taken
        if (stack[at]!.count === 0) stack.pop()
      }
    }
    if (left > 0 && opens) stack.push({ mark, count: left })
    // At the very end it says nothing yet.
    else if (left > 0 && end === text.length) return { close: marks(stack), loose: end - left }
  }
  return { close: marks(stack), loose: undefined }
}
type Open = { mark: string; count: number }[]
const last = (stack: Open, mark: string): number => stack.map((entry) => entry.mark).lastIndexOf(mark)
const marks = (stack: Open): string => [...stack].reverse().map(({ mark, count }) => mark.repeat(count)).join('')

/** A table comes row by row, each once it is whole: `1,` is no amount. Head and line wait for the first row, or they would say that there is none. */
function wholeRows(tail: string): string {
  // With the lines at the edges a table shows from its head on, without them once the line under it is there.
  const table = /(?:^|\n)((?:[ \t>]*\|[^\n]*(?:\n|$))+)$/.exec(tail)?.[1]
    ?? /(?:^|\n)([^\n]*\|[^\n]*\n[ \t>]*:?-+:?[ \t]*(?:\|[ \t:-]*)+(?:\n[^\n]*)*)$/.exec(tail)?.[1]
  if (table === undefined) return tail
  const whole = table.slice(0, table.lastIndexOf('\n') + 1)
  const reads = /^[^\n]*\n[ \t>]*\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*\n[^\n]+\n/.test(whole)
  return tail.slice(0, tail.length - table.length) + (reads ? whole : '')
}

/** The end of the text stands in a code block that is not closed yet. */
export const unfinishedCode = (source: string): boolean => lastBlock(source).fence !== undefined

export function closeTail(source: string): string {
  const { from, fence } = lastBlock(source)
  // The parser closes a code block by itself; half its last line would stand in it as code.
  if (fence !== undefined) return source.replace(new RegExp(`\n[ \t]*\\${fence[0]}{1,${fence.length - 1}}$`), '')
  let tail = wholeRows(source.slice(from).replace(begun, '').replace(kind, ''))
    // Half a link shows its words, half a picture nothing.
    .replace(/!(?:\[[^\]\n]*(?:\](?:\([^)\n]*)?)?)?$/, '')
    .replace(/\[([^\]\n]*)(?:\](?:\([^)\n]*)?)?$/, '$1')
    .replace(/(?<!\\)\\$/, '')
  // A mark spans no further than its item or its heading.
  const inner = /^[\s>]*(?:(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?|#{1,6}\s+|\|)/
  let start = 0
  for (const match of tail.matchAll(/^.*$/gm)) if (inner.test(match[0])) start = match.index + inner.exec(match[0])![0].length
  const { close, loose } = open(tail.slice(start))
  if (loose !== undefined) tail = tail.slice(0, start + loose)
  const end = tail.trimEnd()
  return `${source.slice(0, from)}${end.length > start ? `${end}${close}${tail.slice(end.length)}` : tail}`
}
