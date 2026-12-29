// The renderer behind MarkdownView (D66): marked turns GitHub-flavoured markdown into HTML, a
// private DOMPurify instance sanitises it. Raw HTML in the source is shown as text, never parsed;
// a link that leaves the page's origin opens in a new tab without access to its opener. It answers
// block by block, so that a text which grows leaves what stands above it alone.
import createPurifier, { type WindowLike } from 'dompurify'
import { Marked, type Token, type Tokens } from 'marked'
import { icons } from '../../Icon/icons'
import { closeTail, unfinishedCode } from './tail'
import { reading } from './tasks'

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => escapes[char] ?? char)
}

export interface MarkdownRendererOptions {
  /** Origins images may load from besides the page's own, e.g. `https://files.example` for a storage host. */
  imageHosts?: readonly string[] | undefined
  /** Colours a code block: answers HTML, which is sanitised like everything else, or nothing for a language it does not know. */
  highlight?: ((code: string, language: string) => string | undefined) | undefined
}

export interface MarkdownText {
  /** The level the highest heading of the text gets, so that it fits under the page's own headings. */
  headingLevel?: number | undefined
  /** Who is meant by an @: `{ ada: 'Ada Winterfeld' }`. */
  names?: Readonly<Record<string, string>> | undefined
  /** The text is still being written: an open mark at its end is closed, half a link shows its words only. */
  streaming?: boolean | undefined
  /** The words of a note that begins with `[!WARNING]`, by its kind. */
  notes?: Partial<Record<NoteKind, string>> | undefined
}

const noteKinds = ['note', 'tip', 'important', 'warning', 'caution'] as const
/** The five kinds that GitHub, Obsidian and most assistants write. */
export type NoteKind = (typeof noteKinds)[number]
const noteSigns: Record<NoteKind, keyof typeof icons> = { note: 'info', tip: 'lightbulb', important: 'flag', warning: 'triangle-exclamation-point', caution: 'circle-exclamation-point' }

export interface MarkdownRenderer {
  (source: string, text?: MarkdownText): string
  /** The same, one HTML per block of the text. */
  blocks(source: string, text?: MarkdownText): string[]
}

/**
 * An image source: the page's origin (relative or absolute), an origin of `hosts`, blob (a fresh
 * paste) or a raster data URL; never SVG or HTML data. Markdown written by someone else must not
 * make the reader's browser call a foreign host (tracking, exfiltration through the URL).
 * Classified by the URL the browser loads, resolved like the browser does: its parser reads `\`
 * as `/`, drops tabs and newlines and strips C0 controls, which a pattern on the text misses.
 */
function safeImage(src: string, origin: string, hosts: readonly string[]): boolean {
  let url: URL
  try {
    url = new URL(src, origin === '' || origin === 'null' ? undefined : `${origin}/`)
  } catch {
    return false
  }
  if (url.protocol === 'data:') return /^data:image\/(png|jpeg|gif|webp);/i.test(url.href)
  if (url.protocol === 'blob:') return /^blob:https?:/i.test(url.href)
  return (url.protocol === 'https:' || url.protocol === 'http:') && (url.origin === origin || hosts.includes(url.origin))
}

/** The host of a link that leaves the page's origin; empty for one that cannot be read, which counts as foreign too. */
function foreignHost(href: string, origin: string): string | undefined {
  try {
    const url = new URL(href, origin || undefined)
    return url.origin === origin ? undefined : url.host
  } catch {
    return ''
  }
}

export const icon = (name: keyof typeof icons): string => `<svg class="ui-markdown__icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`

/** Holds on to the last word of a link: a sign alone on the next line would belong to nothing. Its word joiner is not copied with the address. */
const away = (): string => `<span class="ui-markdown__away" aria-hidden="true">\u2060${icon('external-link')}</span>`

/** What character references stand for: marked hands them on as they were written, the browser reads them. */
function createDecoder(document: Document): (text: string) => string {
  const field = document.createElement('textarea')
  return (text) => {
    if (!text.includes('&')) return text
    field.innerHTML = text.replace(/</g, '&lt;')
    return field.value
  }
}

/** A column of amounts or numbers: it is read from the right. A date has two dots or dashes and is none. */
const figure = /^[-+−]?\s*[\p{Sc}]?\s*\d[\d.,'’\s]*\s*(%|[\p{Sc}]|[A-Z]{3})?$/u
const date = /^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}\b/
/** Characters from which on the cells of a column wrap. */
const long = 28
/** "Nov 27", "2:45 PM", "SO-10300": what is short and has a digit in it is read in one piece. */
const whole = /^(?=.*\d).{1,12}$/u

/** marked with our own HTML for what the browser draws poorly: tables, code, tasks, headings, links. */
function createParser(origin: string, options: MarkdownRendererOptions, decode: (text: string) => string) {
  /** The words of inline tokens without their marks. */
  const plain = (tokens: readonly Token[] | undefined): string => (tokens ?? []).map((token) => ('tokens' in token && token.tokens ? plain(token.tokens) : 'text' in token ? decode(String(token.text)) : '')).join('')
  let text: MarkdownText = {}
  let shift = 0
  /** The headings the text is under at this place, by their `#`: a level it leaves out is none to a reader who goes from heading to heading. */
  let above: number[] = []
  /** An @ at the beginning of a word: `git@tom:archive` is an address and means nobody. */
  const mentions = (html: string): string => (text.names === undefined ? html : html.replace(/(^|[^\p{L}\p{N}._@/-])@([\p{L}\p{N}._-]*[\p{L}\p{N}])/gu, (all, before: string, name: string) =>
    (Object.hasOwn(text.names!, name) ? `${before}<span class="ui-markdown__mention">@${escapeHtml(text.names![name]!)}</span>` : all)))
  // A dedicated instance: the module singleton can answer a Promise once an async extension is
  // registered anywhere in the app, and v-html then shows "[object Promise]".
  const parser = new Marked(reading)
  parser.use({
    renderer: {
      html: ({ text }) => escapeHtml(text),
      text(token) {
        if ('tokens' in token && token.tokens) return this.parser.parseInline(token.tokens)
        return mentions('escaped' in token && token.escaped ? token.text : escapeHtml(decode(token.text)))
      },
      heading({ tokens, depth }) {
        above = [...above.filter((each) => each < depth), depth]
        const level = Math.min(6, (text.headingLevel ?? 3) - 1 + above.length)
        return `<h${level} data-rank="${depth + shift - (text.headingLevel ?? 3) + 1}">${this.parser.parseInline(tokens)}</h${level}>\n`
      },
      link({ href: written, title, tokens, text: words }) {
        const href = decode(written)
        const host = foreignHost(href, origin)
        const inner = this.parser.parseInline(tokens)
        // A text that names another address than the link has says where it really goes.
        const claims = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/?#]|$)/i.exec(words.trim())?.[1]
        const real = host && claims && !same(claims, host) ? ` <span class="ui-markdown__host">(${escapeHtml(host)})</span>` : ''
        // Where it goes comes before what its author says about it.
        const said = host || (title ? decode(title) : undefined)
        return `<a href="${escapeHtml(href)}"${said ? ` title="${escapeHtml(said)}"` : ''}>${inner}${host ? away() : ''}</a>${real}`
      },
      image({ href: written, title, text }) {
        const [href, words] = [decode(written), decode(text)]
        if (safeImage(href, origin, options.imageHosts ?? [])) return `<img src="${escapeHtml(href)}" alt="${escapeHtml(words)}"${title ? ` title="${escapeHtml(decode(title))}"` : ''}>`
        const host = foreignHost(href, origin)
        return `<span class="ui-markdown__blocked">${icon('image')}${escapeHtml(words)}${host ? ` (${escapeHtml(host)})` : ''}</span>`
      },
      blockquote({ tokens, text: words }) {
        const name = /^\s*\[!(\w+)\][ \t]*(?:\n|$)/.exec(words)?.[1]
        const kind = noteKinds.find((each) => each === name?.toLowerCase())
        const [lead, ...rest] = tokens as [Tokens.Paragraph, ...Token[]]
        if (kind === undefined || lead.type !== 'paragraph') return `<blockquote>${this.parser.parse(tokens)}</blockquote>\n`
        // Read as it stands, without its first line: read anew, `2. [ ]` under it would become a task that `setTask` does not know.
        const line = lead.tokens.findIndex(({ type }) => type === 'br')
        const inner = `${line < 0 ? '' : `<p>${this.parser.parseInline(lead.tokens.slice(line + 1))}</p>\n`}${this.parser.parse(rest)}`
        return `<div class="ui-markdown__note" data-kind="${kind}">${icon(noteSigns[kind])}<div><p class="ui-markdown__note-name">${escapeHtml(text.notes?.[kind] ?? kind)}</p>${inner}</div></div>\n`
      },
      code({ text: code, lang }) {
        const language = /^[\w+#.-]+/.exec(lang ?? '')?.[0] ?? ''
        const inner = (language && options.highlight?.(code, language)) || escapeHtml(code)
        return `<div class="ui-markdown__code"><div class="ui-markdown__code-head"><span>${escapeHtml(language)}</span><span class="ui-markdown__copy"></span></div><pre class="ui-fade-x"><code>${inner}\n</code></pre></div>\n`
      },
      listitem(item) {
        if (!item.task) return `<li>${this.parser.parse(item.tokens)}</li>\n`
        return `<li class="ui-markdown__task"${item.checked ? ' data-done="true"' : ''}>${this.parser.parse(item.tokens)}</li>\n`
      },
      checkbox: ({ checked }) => `<input type="checkbox"${checked ? ' checked=""' : ''} disabled=""> `,
      table({ header, rows, align }) {
        const columns = header.map((head, index) => {
          const cells = rows.map((row) => plain(row[index]?.tokens).trim())
          const filled = cells.filter((cell) => cell !== '' && !/^[-–]$/.test(cell))
          const side = align[index] ?? (filled.length > 0 && filled.every((cell) => figure.test(cell) && !date.test(cell)) ? 'right' : undefined)
          // A name takes a second line where there is little room, before an amount leaves the picture.
          const words = side !== 'right' && !(filled.length > 0 && filled.every((cell) => whole.test(cell)))
          return `${side ? ` align="${side}"` : ''}${words ? ' data-words="true"' : ''}${[plain(head.tokens), ...cells].some((cell) => cell.length > long) ? ' data-long="true"' : ''}`
        })
        const row = (cells: Tokens.TableCell[], tag: 'th' | 'td'): string => `<tr>${cells.map((cell, index) => `<${tag}${tag === 'th' ? ' scope="col"' : ''}${columns[index]}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join('')}</tr>`
        const name = header.map((head) => plain(head.tokens).trim()).filter(Boolean).join(', ')
        return `<div class="ui-markdown__table ui-fade-x" role="region" aria-label="${escapeHtml(name)}"><table><thead>${row(header, 'th')}</thead><tbody>${rows.map((cells) => row(cells, 'td')).join('')}</tbody></table></div>\n`
      },
    },
  })
  return (source: string, wanted: MarkdownText): string[] => {
    text = wanted
    const tokens = parser.lexer(wanted.streaming ? closeTail(source) : source)
    let highest = 7
    parser.walkTokens(tokens, (token) => { if (token.type === 'heading') highest = Math.min(highest, (token as Tokens.Heading).depth) })
    shift = highest === 7 ? 0 : (wanted.headingLevel ?? 3) - highest
    above = []
    const blocks = tokens.filter((token) => token.type !== 'space' && token.type !== 'def').map((token) => parser.parser([token]).trim())
    // Half a command is not one to copy: its button comes with its last line.
    if (wanted.streaming && (unfinishedCode(source) || endsIndented(tokens))) blocks.push(blocks.pop()!.replace(/<span class="ui-markdown__copy"><\/span>(?![^]*ui-markdown__copy)/, ''))
    return blocks
  }
}

/** The text ends in code that is only set in, also inside a list or a quote: its next line may still come. */
function endsIndented(tokens: readonly Token[]): boolean {
  const last = tokens.filter(({ type }) => type !== 'space').at(-1)
  if (last?.type === 'code') return (last as Tokens.Code).codeBlockStyle === 'indented'
  const inner = last?.type === 'list' ? (last as Tokens.List).items.at(-1)?.tokens : last?.type === 'blockquote' ? last.tokens : undefined
  return inner !== undefined && endsIndented(inner)
}

const bare = (host: string): string => host.toLowerCase().replace(/^www\./, '')
const same = (claimed: string, host: string): boolean => bare(claimed) === bare(host)

/**
 * A render function bound to one window: the browser's in an app, a test DOM's in a test.
 * Without a window (SSR) or a DOM DOMPurify can work on, it shows the escaped text.
 */
export function createMarkdownRenderer(window: (WindowLike & { location?: { origin: string } }) | undefined, options: MarkdownRendererOptions = {}): MarkdownRenderer {
  const escaped = (source: string): string => `<p>${escapeHtml(source)}</p>`
  const plainText: MarkdownRenderer = Object.assign(escaped, { blocks: (source: string) => [escaped(source)] })
  if (window === undefined) return plainText
  const purify = createPurifier(window)
  // Without a working DOM, DOMPurify would hand the HTML back unsanitised: show the text instead.
  if (!purify.isSupported) return plainText
  const origin = window.location?.origin ?? ''
  const hosts = options.imageHosts ?? []
  // DOMPurify's URL rule has no blob: (a pasted image before its upload answers); keep it on images only.
  purify.addHook('uponSanitizeAttribute', (node, data) => {
    if (node.nodeName === 'IMG' && data.attrName === 'src' && /^blob:https?:/i.test(data.attrValue)) data.forceKeepAttr = true
  })
  purify.addHook('afterSanitizeAttributes', (node) => {
    if (node.nodeName === 'IMG' && !safeImage((node as Element).getAttribute('src') ?? '', origin, hosts)) (node as Element).removeAttribute('src')
    if (node.nodeName !== 'A' || !(node as Element).hasAttribute('href')) return
    const link = node as Element
    if (foreignHost(link.getAttribute('href') ?? '', origin) === undefined) return
    link.setAttribute('target', '_blank')
    link.setAttribute('rel', 'noopener noreferrer nofollow')
  })
  const parse = createParser(origin, options, createDecoder((window as unknown as Window).document))
  const blocks = (source: string, text: MarkdownText = {}): string[] => parse(source, text).map((html) => purify.sanitize(html))
  return Object.assign((source: string, text?: MarkdownText) => blocks(source, text).join(''), { blocks })
}
