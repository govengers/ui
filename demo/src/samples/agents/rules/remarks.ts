// Where the text of an agent and its switches contradict each other. The switches decide what happens; a text
// that says something else makes an agent try, fail and ask.
import type { Cents, Id, Setup, ToolRule } from '../model'

/** The words of a text that mean a tool, by the tool's id. */
const words: Record<Id, RegExp> = {
  pay: /\bpay\b|\bpaid\b/i, mail: /\bwrite to\b|\be-?mail\b/i, book: /\bchange (a|the) booking\b/i, search: /\bhandbook\b|\bmanuals?\b/i, merge: /\bmerge\b/i, live: /\bput .*\blive\b/i, restart: /\brestart\b/i, call: /\bcall\b/i,
  block: /\brefuse\b/i, account: /\bbank account\b/i, match: /\brelease\b/i, publish: /\bpublish\b/i, draft: /\bdraft\b/i, tests: /\brun all tests\b/i, code: /\bbranch\b/i, compare: /\bservers?\b/i,
}
export interface Remark { line: number; text: string; tool: ToolRule; kind: 'never' | 'asks' | 'amount'; amount: Cents | null }

export function remarksOn({ instructions, tools }: Setup): Remark[] {
  const lines = instructions.split('\n').map((text, at) => ({ text: text.replace(/^- /, ''), line: at + 1 })).filter(({ text }) => !/\bnever\b|\bnot\b/i.test(text))
  return tools.flatMap((tool): Remark[] => {
    const said = lines.filter(({ text }) => words[tool.id]?.test(text))
    const alone = said.find(({ text }) => /without asking/i.test(text))
    const amount = alone === undefined ? null : Number(/€([\d,]+(?:\.\d\d)?)/.exec(alone.text)?.[1]?.replace(/,/g, '') ?? NaN) * 100
    if (tool.mode === 'never') return said[0] === undefined ? [] : [{ ...said[0], tool, kind: 'never', amount: null }]
    if (alone === undefined) return []
    if (tool.mode === 'asks') return [{ ...alone, tool, kind: 'asks', amount: null }]
    return amount === null || Number.isNaN(amount) || amount === tool.upTo ? [] : [{ ...alone, tool, kind: 'amount', amount }]
  })
}
