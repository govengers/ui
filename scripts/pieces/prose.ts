// The words of a card as HTML (site): Markdown read while the site is built. Links between cards
// become addresses of the site, other files lead to the repository, and numbers of decisions go.

import { posix } from 'node:path'
import { Marked } from 'marked'
import { withoutNumbers } from '../numbers'
import { escape, highlight, languageOf, type Language } from './highlight'

export const repository = 'https://github.com/govengers/ui'

/** The address of a card on the site: ui/Button/Button.md is /ui/Button, ui/format.md is /ui/format. */
export function addressOf(card: string): string {
  const parts = card.replace(/\.md$/, '').split('/')
  return parts.at(-1) === parts.at(-2) ? parts.slice(0, -1).join('/') : parts.join('/')
}

/** Reads the Markdown of one card; `known` are the paths of all cards, `base` is where the site stands. */
export function prose(card: string, known: ReadonlySet<string>, base = '/'): { block: (text: string) => string; inline: (text: string) => string } {
  const marked = new Marked({
    renderer: {
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens)
        if (/^[a-z]+:/.test(href)) return `<a href="${escape(href)}" rel="noopener">${text}</a>`
        const [path = '', hash = ''] = href.split('#')
        // `[Props](#props)` is a place on the same page.
        const target = path === '' ? card : posix.normalize(posix.join(posix.dirname(card), path))
        const place = hash ? `#${escape(hash)}` : ''
        const to = `${addressOf(target)}${place}`
        return path === '' || known.has(target)
          ? `<a href="${base}${to}" data-to="/${to}">${text}</a>`
          : `<a href="${repository}/blob/main/${escape(target)}${place}" rel="noopener">${text}</a>`
      },
      // Named "Remove <text>": what stands in angle brackets is a word of the sentence. The one element a card writes is a key.
      html: ({ text }) => (/^<\/?kbd>$/.test(text) ? text : escape(text)),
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
        return `<div class="scroll" tabindex="0"><table><thead><tr>${cells(token.header, 'th')}</tr></thead><tbody>${token.rows.map(row => `<tr>${cells(row, 'td')}</tr>`).join('')}</tbody></table></div>`
      },
    },
  })
  return {
    block: text => marked.parse(withoutNumbers(text), { async: false }).trim(),
    inline: text => marked.parseInline(withoutNumbers(text), { async: false }).trim(),
  }
}
