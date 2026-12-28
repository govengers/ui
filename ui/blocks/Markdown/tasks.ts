// The tasks of a markdown text, in the order in which MarkdownView draws them.

/** The lines that are tasks: outside code, in a list, also inside a quote or a list of its own. */
function taskLines(lines: readonly string[]): number[] {
  let fence: string | undefined
  return lines.flatMap((line, at) => {
    const mark = /^[\s>]*(`{3,}|~{3,})/.exec(line)?.[1]
    if (mark !== undefined && (fence === undefined || (mark[0] === fence[0] && mark.length >= fence.length))) fence = fence === undefined ? mark : undefined
    return fence === undefined && /^[\s>]*(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s+\S/.test(line) ? [at] : []
  })
}

/** The text with its task number `index` ticked or not. */
export function setTask(source: string, index: number, done: boolean): string {
  const lines = source.split('\n')
  const at = taskLines(lines)[index]
  if (at === undefined) return source
  lines[at] = lines[at]!.replace(/\[[ xX]\]/, done ? '[x]' : '[ ]')
  return lines.join('\n')
}

/** How far it is: for "2 of 5" beside a title. */
export function countTasks(source: string): { done: number; total: number } {
  const lines = source.split('\n')
  const tasks = taskLines(lines)
  return { done: tasks.filter((at) => /\[[xX]\]/.test(lines[at]!)).length, total: tasks.length }
}
