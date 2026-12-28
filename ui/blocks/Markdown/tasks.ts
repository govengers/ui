// The tasks of a markdown text, in the order in which MarkdownView draws them. What is a task is asked
// of the parser that draws them: a pattern counts one in an example or misses one in a list of a list,
// and a tick then lands in another line than the one that was pressed.
import { Marked, type Token, type Tokens } from 'marked'

/** How the text is read, here and in markdown.ts. */
export const reading = { async: false, gfm: true, breaks: true } as const
const parser = new Marked(reading)

/** Whether each task is done, as the parser sees it. */
function states(source: string): boolean[] {
  const done: boolean[] = []
  parser.walkTokens(parser.lexer(source), (token: Token) => {
    if (token.type === 'list_item' && (token as Tokens.ListItem).task) done.push((token as Tokens.ListItem).checked === true)
  })
  return done
}

/**
 * Where the box of each task stands in the text. The parser does not say, so every `[ ]` gets a number
 * and is ticked or not by its digits, one reading per binary digit: 100 boxes are found in seven.
 */
function places(source: string): number[] {
  const marks = [...source.matchAll(/\[[ xX]\]/g)].map((mark) => mark.index)
  const numbers = states(source).map(() => 0)
  if (numbers.length === 0) return []
  for (let digit = 1; digit <= marks.length; digit *= 2) {
    let text = ''
    let from = 0
    marks.forEach((at, index) => {
      text += `${source.slice(from, at)}${Math.floor((index + 1) / digit) % 2 === 1 ? '[x]' : '[ ]'}`
      from = at + 3
    })
    states(text + source.slice(from)).forEach((done, task) => { if (done && task < numbers.length) numbers[task]! += digit })
  }
  return numbers.map((number) => marks[number - 1] ?? -1)
}

/** The text with its task number `index` ticked or not. */
export function setTask(source: string, index: number, done: boolean): string {
  const at = places(source)[index] ?? -1
  return at < 0 ? source : `${source.slice(0, at)}${done ? '[x]' : '[ ]'}${source.slice(at + 3)}`
}

/** How far it is: for "2 of 5" beside a title. */
export function countTasks(source: string): { done: number; total: number } {
  const all = states(source)
  return { done: all.filter(Boolean).length, total: all.length }
}
