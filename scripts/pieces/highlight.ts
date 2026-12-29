// Code in the colours of the look (site): Shiki reads the code while the site is built and every
// token becomes a span with a class of one letter, so the browser needs no highlighter and a look
// colours code through its own tokens (CodeView.vue says which).

import { createHighlighterCoreSync, type ThemedToken } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import css from '@shikijs/langs/css'
import json from '@shikijs/langs/json'
import markdown from '@shikijs/langs/markdown'
import shell from '@shikijs/langs/shellscript'
import typescript from '@shikijs/langs/typescript'
import vue from '@shikijs/langs/vue'

export type Language = 'vue' | 'ts' | 'css' | 'json' | 'md' | 'sh'

/** Class, and the scopes that get it. A theme names colours; here a colour is only the name of a class. */
const kinds = {
  c: ['comment', 'punctuation.definition.comment'],
  s: ['string', 'punctuation.definition.string', 'constant.other.color', 'support.constant.property-value'],
  k: ['keyword', 'storage', 'variable.language', 'punctuation.definition.keyword'],
  n: ['constant.numeric', 'constant.language', 'constant.character', 'keyword.other.unit'],
  t: ['entity.name.tag', 'support.class.component', 'entity.other.attribute-name.class', 'entity.name.section'],
  a: ['entity.other.attribute-name', 'support.type.property-name', 'variable.css', 'meta.directive.vue punctuation'],
  p: ['punctuation', 'keyword.operator', 'meta.brace', 'storage.type.function.arrow'],
} as const
type Kind = keyof typeof kinds
const colour = (index: number): string => `#00000${index + 1}`
const names = Object.keys(kinds) as Kind[]
const classes = new Map(names.map((name, index) => [colour(index), name]))

const highlighter = createHighlighterCoreSync({
  engine: createJavaScriptRegexEngine({ forgiving: true }),
  langs: [css, json, markdown, shell, typescript, vue],
  themes: [{ name: 'classes', type: 'light', fg: '#000000', bg: '#ffffff', settings: names.map((name, index) => ({ scope: [...kinds[name]], settings: { foreground: colour(index) } })) }],
})

export const escape = (text: string): string => text.replace(/[&<>"]/g, sign => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]!)

/** Code as HTML; `from` and `to` cut a part out of it after the whole was read, so its colours stay right. */
export function highlight(code: string, lang: Language, from = 0, to = code.length): string {
  let start = 0
  const rows = code.split('\n').map(text => ({ from: start, to: (start += text.length + 1) - 1 }))
  const lines = highlighter.codeToTokensBase(code, { lang, theme: 'classes' })
  return rows.flatMap((row, index) => (row.to < from || row.from > to ? [] : [line(lines[index] ?? [], from, to)])).join('\n')
}

/** What of one line lies inside the range; neighbours of one kind share an element. */
function line(tokens: readonly ThemedToken[], from: number, to: number): string {
  const parts: { kind: Kind | undefined; text: string }[] = []
  for (const { content, offset, color } of tokens) {
    const text = content.slice(Math.max(0, from - offset), Math.max(0, to - offset))
    if (text === '') continue
    const kind = text.trim() === '' ? parts.at(-1)?.kind : classes.get((color ?? '').toLowerCase())
    if (parts.length > 0 && parts.at(-1)!.kind === kind) parts.at(-1)!.text += text
    else parts.push({ kind, text })
  }
  return parts.map(({ kind, text }) => (kind ? `<i class="${kind}">${escape(text)}</i>` : escape(text))).join('')
}

export function languageOf(path: string): Language {
  const end = path.split('.').at(-1)!
  return end === 'vue' || end === 'css' || end === 'json' || end === 'md' ? end : 'ts'
}
