// What the guides of the site (demo/src/site/guides) know at build time: the files of a look with
// their sizes, the tokens from the card ui/tokens.md, and the patterns. Types: demo/src/site/guides/virtual.d.ts.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { bullets, frontMatter, list, plain, sections, table } from '../../scripts/markdown'
import type { Guide, LookFiles, TokenGroup } from '../src/site/guides/virtual'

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

/** The tables of ui/tokens.md: which token is for what, group by group. */
export function tokenGroups(root: string): TokenGroup[] {
  const body = frontMatter(read(root, 'ui/tokens.md'))!.body
  return [...sections(body)].flatMap(([title, text]) => {
    // A section may hold two tables ("Movements": the classes, then the tokens).
    const rows = text.split(/\n(?=\|[^\n]*\|\n\|[-| ]+\|)/).flatMap(part => table(part)).flatMap(row => {
      const cell = row['Token'] ?? row['Part']
      const names = [...(cell ?? '').matchAll(/`(--ui-[\w-]+)`/g)].map(match => match[1]!)
      return names.length === 0 ? [] : [{ names, use: row['For'] ?? '' }]
    })
    if (rows.length === 0) return []
    const intro = text.split('\n\n').find(part => part && !part.startsWith('|') && !part.startsWith('-'))
    return [{ title, intro: intro?.replace(/\n/g, ' ') ?? '', rows }]
  })
}

/** The patterns, by the address of their page. */
export function guides(root: string): Guide[] {
  return readdirSync(join(root, 'patterns')).filter(name => name.endsWith('.md')).sort().map(name => {
    const { fields, body } = frontMatter(read(root, `patterns/${name}`))!
    return { slug: name.replace('.md', ''), title: plain(fields['name']), line: fields['line'] ?? '', uses: list(fields['uses']), chapters: [...sections(body).keys()].filter(Boolean), rules: bullets(sections(body).get('Rules')).length }
  })
}

/** The Vite plugin; the tests get the same modules from scripts/test/setup.ts. */
export function guidesPlugin(root: string) {
  const sources: Record<string, () => string> = {
    'virtual:look-files': () => `export const lookFiles = ${JSON.stringify(lookFiles(root))}`,
    'virtual:token-groups': () => `export const tokenGroups = ${JSON.stringify(tokenGroups(root))}`,
    'virtual:patterns': () => `export const guides = ${JSON.stringify(guides(root))}`,
  }
  return {
    name: 'guides',
    resolveId: (source: string) => (source in sources ? `\0${source}` : undefined),
    load(this: { addWatchFile(path: string): void }, id: string) {
      const make = id.startsWith('\0') ? sources[id.slice(1)] : undefined
      if (!make) return undefined
      this.addWatchFile(join(root, 'ui', 'tokens.md'))
      return make()
    },
  }
}
