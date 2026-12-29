// One real HTML file per address, made from the built shell: GitHub Pages answers 200 with a title,
// a description and the text of the page, where it answered 404 with an empty document. The text
// stands in #app until Vue mounts over it; with scripts it stays hidden, and shows by itself when
// they do not come.

import { marked } from 'marked'
import { home } from '../../demo/src/site/files/prompts'

export interface Page {
  /** Below the site's root, `` for the first page, `ui/Button`; with a slash at its end it is a folder's own page. */
  route: string
  title: string
  description: string
  /** The same page for an agent, below the root. */
  markdown: string
  /** What stands in it, as Markdown. */
  body: string
}

export const siteName = 'govengers/ui'

const style = `<style>
.static { max-width: 52rem; margin: 0 auto; padding: var(--ui-space-6, 1.5rem) var(--ui-page-p, 1rem); line-height: 1.5; overflow-wrap: anywhere; }
.static :is(h1, h2, p, ul, ol, pre, table, blockquote) { margin: 0 0 var(--ui-space-4, 1rem); }
.static :is(h1, h2, h3, th) { font-weight: var(--ui-weight-semibold, 600); }
.static h2 { margin-top: var(--ui-space-8, 2rem); font-size: var(--ui-text-lg, 1.125rem); }
.static blockquote { font-size: var(--ui-text-lg, 1.125rem); color: var(--ui-ink-2, inherit); }
.static blockquote p { margin: 0; }
.static :is(ul, ol) { padding-inline-start: var(--ui-space-5, 1.25rem); }
.static a { color: var(--ui-accent, LinkText); }
.static pre { overflow-x: auto; padding: var(--ui-space-4, 1rem); background: var(--ui-sunk, Canvas); border-radius: var(--ui-radius-card, 0); white-space: pre; }
.static table { display: block; overflow-x: auto; border-collapse: collapse; }
.static :is(th, td) { padding: var(--ui-space-2, 0.5rem) var(--ui-space-3, 0.75rem) var(--ui-space-2, 0.5rem) 0; text-align: start; vertical-align: top; border-bottom: 1px solid var(--ui-divider, GrayText); overflow-wrap: normal; }
[data-scripts] .static { visibility: hidden; animation: static-shown 0s 6s forwards; }
@keyframes static-shown { to { visibility: visible; } }
</style>
<script>document.documentElement.dataset.scripts = ''</script>`

/** The shell with the head and the text of one page. */
export function html(shell: string, page: Page, base: string): string {
  const title = page.route === '' ? `${siteName}: Vue components you copy into your project` : `${page.title} - ${siteName}`
  const head = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(page.description)}" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(page.description)}" />`,
    `<link rel="canonical" href="${home}${page.route}" />`,
    `<link rel="alternate" type="${page.markdown.endsWith('.txt') ? 'text/plain' : 'text/markdown'}" href="${base}${page.markdown}" />`,
    `<link rel="describedby" type="text/plain" href="${base}llms.txt" />`,
    style,
  ].join('\n    ')
  const bare = shell.replace(/\s*<title>[\s\S]*?<\/title>/, '').replace(/\s*<meta name="description"[^>]*>/, '')
  if (!bare.includes('</head>') || !bare.includes('<div id="app"></div>')) throw new Error('site: the built index.html has no </head> or no empty <div id="app">')
  // Functions, because a `$` in a card is no replacement pattern.
  return bare
    .replace('</head>', () => `  ${head}\n  </head>`)
    .replace('<div id="app"></div>', () => `<div id="app"><main class="static">${text(page, base)}<p><a href="${base}${page.markdown}">This page as Markdown</a>, <a href="${base}llms.txt">all pages</a>.</p></main></div>`)
}

/** Markdown as HTML; a link to a Markdown page of the site leads to its page, a sentence no link. */
function text(page: Page, base: string): string {
  const here = new URL(page.markdown, 'https://site.invalid/')
  return marked.parse(page.body, { async: false, gfm: true })
    .replace(/<(script|style)\b/g, '&lt;$1')
    .replace(/href="([^"]+)"/g, (_, href: string) => {
      const own = href.startsWith(home) ? href.slice(home.length) : /^[a-z]+:/.test(href) ? undefined : new URL(href, here).pathname.slice(1) + new URL(href, here).hash
      // GitHub Pages sends copy.ts as a video, which a browser would try to play.
      return own === undefined ? `href="${href}"` : `href="${base}${pageOf(own)}"${own.endsWith('.ts') ? ' download' : ''}`
    })
}

/** The page of a Markdown file; files that have none (the skill, the checklist, llms.txt) are linked themselves. */
export function pageOf(address: string): string {
  const [file = '', hash] = address.split('#')
  if (!file.endsWith('.md') || file.startsWith('.well-known/') || file === 'not-here.md' || file === 'checklist.md') return address
  return `${file.slice(0, -'.md'.length).replace(/^apps\/(.+)$/, 'app/$1/')}${hash === undefined ? '' : `#${hash}`}`
}

const escape = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
