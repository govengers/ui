// An issue's text in the parts it is drawn in: prose, and the lists of boxes somebody ticks. A box
// keeps its number in the whole text, which is what toggleTask turns over.
export interface Prose { kind: 'prose'; source: string }
export interface Tasks { kind: 'tasks'; heading: string | null; tasks: { index: number; text: string; done: boolean }[] }

/** A title, or what somebody wrote, for more than one line: what was measured stays in one piece, "5 °C" is not torn apart. */
export const titled = (title: string): string => title.replace(/(\d) (?=(?:°C|%|[mµk]?[AVWs]|dB|mm)(?![\p{L}\d]))/gu, '$1\u00a0')

const task = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/
const heading = /^#{1,6}\s+(.*)$/

export function partsOf(text: string): (Prose | Tasks)[] {
  const parts: (Prose | Tasks)[] = []
  let prose: string[] = []
  let index = 0
  const flush = (): void => {
    if (prose.some((line) => line.trim() !== '')) parts.push({ kind: 'prose', source: prose.join('\n').trim() })
    prose = []
  }
  for (const line of text.split('\n')) {
    const box = task.exec(line)
    if (box === null) {
      prose.push(line)
      continue
    }
    const last = parts.at(-1)
    const entry = { index: index++, text: box[2]!, done: box[1] !== ' ' }
    if (last?.kind === 'tasks' && prose.every((each) => each.trim() === '')) {
      last.tasks.push(entry)
      prose = []
      continue
    }
    // The heading right above belongs to the boxes: it says how many are ticked.
    while (prose.at(-1)?.trim() === '') prose.pop()
    const title = heading.exec(prose.at(-1) ?? '')?.[1] ?? null
    if (title !== null) prose.pop()
    flush()
    parts.push({ kind: 'tasks', heading: title, tasks: [entry] })
  }
  flush()
  return parts
}
