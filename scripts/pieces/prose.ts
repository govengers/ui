// The words of a card as HTML (site): Markdown read while the site is built. Links between cards
// become addresses of the site, other files lead to the repository, and numbers of decisions
// ("(D23)") go: they say nothing to somebody who does not have docs/design.md beside him.

import { posix } from 'node:path'
import { Marked } from 'marked'
import { escape, highlight, languageOf, type Language } from './highlight'

export const repository = 'https://github.com/govengers/ui'

/** The address of a card on the site: ui/Button/Button.md is /ui/Button, ui/format.md is /ui/format. */
export function addressOf(card: string): string {
  const parts = card.replace(/\.md$/, '').split('/')
  return parts.at(-1) === parts.at(-2) ? parts.slice(0, -1).join('/') : parts.join('/')
}

const numbers = 'D\\d+(?:(?:,| and| to)\\s*D\\d+)*'
const alone = new RegExp(`\\s*\\((?:see )?${numbers}\\)`, 'g')
const last = new RegExp(`,\\s*${numbers}(?=\\))`, 'g')
const first = new RegExp(`(?<=\\()${numbers}[:;,]\\s*`, 'g')
const foreign = new RegExp(`\\b(livewire|auth) ${numbers}`, 'g')
export const withoutDecisions = (text: string): string => text.replace(alone, '').replace(last, '').replace(first, '').replace(foreign, '$1')

/** Reads the Markdown of one card; `known` are the paths of all cards, `base` is where the site stands. */
export function prose(card: string, known: ReadonlySet<string>, base = '/'): { block: (text: string) => string; inline: (text: string) => string } {
  const marked = new Marked({
    renderer: {
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens)
        if (/^[a-z]+:/.test(href)) return `<a href="${escape(href)}" rel="noopener">${text}</a>`
        const [path = '', hash = ''] = href.split('#')
        const target = posix.normalize(posix.join(posix.dirname(card), path))
        const to = `${addressOf(target)}${hash ? `#${escape(hash)}` : ''}`
        return known.has(target)
          ? `<a href="${base}${to}" data-to="/${to}">${text}</a>`
          : `<a href="${repository}/blob/main/${escape(target)}" rel="noopener">${text}</a>`
      },
      // A short name stays in one piece: a browser breaks `--ui-ink` behind its hyphens.
      codespan: ({ text }) => `<code${text.length <= 32 ? ' class="w"' : ''}>${escape(text)}</code>`,
      code({ text, lang }) {
        const language = (['vue', 'ts', 'css', 'json', 'md', 'sh'] as Language[]).find(each => each === (lang === 'bash' ? 'sh' : lang === 'html' ? 'vue' : lang)) ?? languageOf('x.ts')
        return `<pre class="code" tabindex="0"><code>${highlight(text, language)}</code></pre>`
      },
      table(token) {
        // On a phone a row of three columns or more stands as a block, and each cell says what it is.
        const heads = token.header.map(cell => escape(cell.text))
        const cells = (row: typeof token.header, tag: string): string => row.map((cell, index) => `<${tag}${tag === 'td' && index > 0 && heads.length > 2 ? ` data-head="${heads[index]}"` : ''}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join('')
        return `<div class="scroll"><table><thead><tr>${cells(token.header, 'th')}</tr></thead><tbody>${token.rows.map(row => `<tr>${cells(row, 'td')}</tr>`).join('')}</tbody></table></div>`
      },
    },
  })
  return {
    block: text => marked.parse(withoutDecisions(text), { async: false }).trim(),
    inline: text => marked.parseInline(withoutDecisions(text), { async: false }).trim(),
  }
}
