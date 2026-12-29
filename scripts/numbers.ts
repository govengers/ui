// The numbers of decisions ("(D23)") and principles ("(P9)") in the texts of this repository. They say nothing to
// somebody who does not have docs/design.md and MANIFESTO.md beside him, so the site and every copy go without.

const whose = '(?:livewire |auth )?'
const numbers = `${whose}[DP]\\d+(?:(?:,| and| to)\\s*${whose}[DP]\\d+)*`
const alone = new RegExp(`\\s*\\((?:see )?${numbers}\\)`, 'g')
const last = new RegExp(`[,;]\\s*${numbers}(?=[),;:.]|$)`, 'gm')
const first = new RegExp(`(?<=\\()${numbers}[:;,]\\s*`, 'g')
const foreign = /\b(livewire|auth) D\d+(?:(?:,| and| to)\s*D\d+)*/g

export const withoutNumbers = (text: string): string => text.replace(alone, '').replace(last, '').replace(first, '').replace(foreign, '$1')

/** The same for code: only what its comments say, never an expression or a text of the application. */
export const withoutNumbersInComments = (code: string): string => code
  .replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/[^\n]*/g, part => (/^(\/|<!--)/.test(part) ? withoutNumbers(part) : part))
