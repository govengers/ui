// What the guides of the site (demo/src/site/guides) know at build time: the files of a look with
// their sizes, the tokens from the card ui/tokens.md, and the patterns. Types: demo/src/site/guides/virtual.d.ts.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'
import { readCards } from '../../scripts/cards'
import { frontMatter, list, plain, sections, table } from '../../scripts/markdown'
import { addressOf, prose } from '../../scripts/pieces/prose'
import type { Guide, GuidePage, LookFiles, TokenGroup } from '../src/site/guides/virtual'
import { madeOf } from './made'

const read = (root: string, path: string): string => readFileSync(join(root, path), 'utf8')
const file = (root: string, path: string) => ({ path, bytes: statSync(join(root, path)).size })

/** Every look with what has to be copied for it, in the order of the imports. */
export function lookFiles(root: string): Record<string, LookFiles> {
  const shared = ['ui/tokens.css', 'ui/base.css', 'ui/motion.css'].map(path => file(root, path))
  return Object.fromEntries(readdirSync(join(root, 'ui', 'presets')).filter(name => name.endsWith('.css')).map(name => {
    const css = `ui/fonts/${name}`
    const text = read(root, css)
    const faces = [...new Set([...text.matchAll(/url\("\.\/([^"]+)"\)/g)].map(match => join(dirname(css), match[1]!)))].map(path => file(root, path))
    // The first line of each family's block names its version, its licence and where it comes from.
    const families = [...text.matchAll(/^\/\* (.+?) ([\d.]+), (OFL-1\.1), (https:\/\/\S+?),/gm)].map(([, family, version, licence, source]) => ({ family: family!, version: version!, licence: licence!, source: source! }))
    return [name.replace('.css', ''), { shared, fonts: file(root, css), faces, families, preset: file(root, `ui/presets/${name}`) }]
  }))
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** The tables of ui/tokens.md: which token is for what, group by group. */
export function tokenGroups(root: string): TokenGroup[] {
  const body = frontMatter(read(root, 'ui/tokens.md'))!.body
  const { inline } = prose('ui/tokens.md', new Set(readCards(root).map(card => card.path)))
  return [...sections(body)].flatMap(([title, text]) => {
    // A section may hold two tables ("Movements": the classes, then the tokens).
    const rows = text.split(/\n(?=\|[^\n]*\|\n\|[-| ]+\|)/).flatMap(part => table(part)).flatMap(row => {
      const cell = row['Token'] ?? row['Part']
      const names = [...(cell ?? '').matchAll(/`(--ui-[\w-]+)`/g)].map(match => match[1]!)
      return names.length === 0 ? [] : [{ names, use: inline(capital(row['For'] ?? '')) }]
    })
    if (rows.length === 0) return []
    const intro = text.split('\n\n').find(part => part && !part.startsWith('|') && !part.startsWith('-'))
    return [{ title, intro: inline(intro?.replace(/\n/g, ' ') ?? ''), rows }]
  })
}

const slugs = (root: string): string[] => readdirSync(join(root, 'patterns')).filter(name => name.endsWith('.md')).map(name => name.replace('.md', '')).sort()

/** The patterns, by the address of their page. */
export function guides(root: string): Guide[] {
  return slugs(root).map(slug => {
    const { fields } = frontMatter(read(root, `patterns/${slug}.md`))!
    return { slug, title: plain(fields['name']), line: fields['line'] ?? '', uses: list(fields['uses']).length }
  })
}

/** One pattern, read: its chapters as HTML, and the pieces it is about with their addresses. */
export function guidePage(root: string, slug: string): GuidePage {
  const path = `patterns/${slug}.md`
  const text = read(root, path)
  const { fields, body } = frontMatter(text)!
  const cards = readCards(root)
  const { block } = prose(path, new Set(cards.map(card => card.path)))
  const pieces = new Map(cards.filter(card => card.tier !== 'pattern').map(card => [card.name, card]))
  // The first time a chapter names a piece, the name leads to its page.
  const linked = (made: string): string => {
    const html = made.replace(/\s*\(P\d+\)/g, '')
    const met = new Set<string>()
    return html.replace(/<pre[\s\S]*?<\/pre>|<a [\s\S]*?<\/a>|<code(?: class="w")?>(\w+)<\/code>/g, (all, name?: string) => {
      const card = name === undefined || met.has(name) ? undefined : pieces.get(name)
      if (!card) return all
      met.add(name!)
      return `<a href="/${addressOf(card.path)}" data-to>${all}</a>`
    })
  }
  const all = [...sections(body)]
  const [, lead = ''] = all[0]!
  return {
    slug, title: plain(fields['name']), line: fields['line'] ?? '',
    lead: linked(block(lead.replace(/^# .*$/m, '').trim())),
    chapters: all.slice(1).map(([title, content]) => ({ id: title.toLowerCase().replace(/\W+/g, '-').replace(/^-|-$/g, ''), title, html: linked(block(content)) })),
    pieces: list(fields['uses']).flatMap(name => { const card = pieces.get(name); return card ? [{ name, to: `/${addressOf(card.path)}`, line: card.line }] : [] }),
  }
}

/** The Vite plugin; the tests get the same modules from scripts/test/setup.ts. */
export function guidesPlugin(root: string): Plugin {
  const sources: Record<string, () => string> = {
    'virtual:look-files': () => `export const lookFiles = ${JSON.stringify(lookFiles(root))}`,
    'virtual:token-groups': () => `export const tokenGroups = ${JSON.stringify(tokenGroups(root))}`,
    'virtual:patterns': () => `export const guides = ${JSON.stringify(guides(root))}\nexport const pages = {${slugs(root).map(slug => `\n  ${JSON.stringify(slug)}: () => import('virtual:pattern/${slug}')`)}\n}`,
  }
  const pattern = /^\0?virtual:pattern\/([\w-]+)$/
  return {
    name: 'guides',
    resolveId: (source: string) => (source in sources || pattern.test(source) ? `\0${source}` : undefined),
    // Cards name the pieces of a pattern; the sizes of a look are those of its files.
    ...madeOf(root, /^((ui|pages|patterns)\/.*\.md|ui\/(tokens|base|motion)\.css|ui\/(presets|fonts)\/.*)$/, id => {
      const slug = pattern.exec(id)?.[1]
      if (slug) return `export const page = ${JSON.stringify(guidePage(root, slug))}`
      return id.startsWith('\0') ? sources[id.slice(1)]?.() : undefined
    }),
  }
}
