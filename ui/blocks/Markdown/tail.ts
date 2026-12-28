// The end of a text that is still being written: marks that are open there are closed, so that a
// reader never sees `**` or half an address flash by. Only the last block is touched.

/** Whether the text ends inside a code block, which needs nothing: the parser closes it. */
function inFence(source: string): boolean {
  let fence: string | undefined
  for (const line of source.split('\n')) {
    const mark = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1]
    if (mark === undefined) continue
    if (fence === undefined) fence = mark
    else if (mark[0] === fence[0] && mark.length >= fence.length) fence = undefined
  }
  return fence !== undefined
}

const count = (text: string, mark: RegExp): number => text.match(mark)?.length ?? 0

export function closeTail(source: string): string {
  if (inFence(source)) return source
  const gap = source.lastIndexOf('\n\n')
  const at = gap < 0 ? 0 : gap + 2
  const head = source.slice(0, at)
  let tail = source.slice(at)
  // A table is one as soon as its second line has come; until then its first is held back.
  const last = tail.trimStart()
  if (last.startsWith('|') && !/\n\s*\|?[\s:|-]*-[\s:|-]*(\n|$)/.test(last)) return head
  // Half a link: its words, without the address.
  tail = tail.replace(/!?\[([^\]\n]*)(\]\([^)\s]*|\]?)$/, '$1')
  const outside = tail.replace(/`[^`\n]*`/g, '')
  if (count(outside, /`/g) % 2 === 1) return `${head}${tail}\``
  // A mark that has only just begun says nothing yet.
  tail = tail.replace(/(^|\s)(\*{1,3}|_{1,3}|~~)$/, '$1')
  const marks = tail.replace(/`[^`\n]*`/g, '').replace(/^\s*[*+-] /gm, '')
  const bold = count(marks, /\*\*/g) % 2 === 1
  const italic = count(marks.replace(/\*\*/g, ''), /\*/g) % 2 === 1
  const end = tail.trimEnd()
  return `${head}${end}${italic ? '*' : ''}${bold ? '**' : ''}${tail.slice(end.length)}`
}
