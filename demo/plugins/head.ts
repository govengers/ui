// The look before the first paint: a script in the head reads the address and what the person chose
// last, sets theme, density and motion on <html> and writes the links of the look, which the browser
// waits for. Built pages only: the dev server knows no file names yet, presets.ts does the same there.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { applications, first, type First, type Known } from '../src/first'

/** Look: the address of its stylesheet, of its faces, and of the file with the letters of running text. */
type Files = Record<string, [preset: string, fonts?: string, face?: string]>

/** Runs in the page: everything it needs comes in as arguments. */
function paint(base: string, known: Known, files: Files, begin: typeof first): void {
  const begun: First = begin(location.pathname.slice(base.length), location.search, (key) => { try { return localStorage.getItem('demo.' + key) } catch { return null } }, known)
  const root = document.documentElement
  if (begun.theme !== 'auto') root.dataset['theme'] = begun.theme
  if (begun.density !== 'comfortable') root.dataset['density'] = begun.density
  if (begun.motion !== 'system') root.dataset['motion'] = begun.motion
  const [preset, fonts, face] = files[begun.look]!
  const link = (rel: string, href: string | undefined, more: string): string => (href ? '<link rel="' + rel + '" href="' + href + '" ' + more + '>' : '')
  document.write(link('preload', face, 'as="font" type="font/woff2" crossorigin') + link('stylesheet', fonts, 'data-first') + link('stylesheet', preset, 'data-first'))
}

/** The sample applications as far as the head needs them, read from the list: a build cannot run it, it leads to every page. */
export function samplesOf(source: string): Known['samples'] {
  const list = source.slice(source.indexOf('samples: readonly SampleEntry[]'))
  return list.split(/\n {2}\{\n/).slice(1).map(entry => {
    const value = (key: string): string | undefined => new RegExp(`^ {4}${key}: ['"]([^'"]+)['"]`, 'm').exec(entry)?.[1]
    return { id: value('id')!, look: value('look')!, theme: value('theme'), density: value('density') }
  })
}

export function headScript(base: string, known: Known, files: Files): string {
  return `(${paint.toString()})(${[base, known, files].map(value => JSON.stringify(value)).join(',')},${first.toString()})`
}

export function head(root: string): Plugin {
  let base = '/'
  return {
    name: 'first-paint',
    apply: 'build',
    configResolved(config) { base = config.base },
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const files: Files = {}
        const assets = Object.values(bundle ?? {}).flatMap(file => (file.type === 'asset' ? [file] : []))
        const href = (name: string): string | undefined => {
          const found = assets.find(asset => asset.originalFileNames.some(original => original.replaceAll('\\', '/').endsWith(name)))
          return found && `${base}${found.fileName}`
        }
        const presets = [...new Set(assets.flatMap(asset => asset.originalFileNames).flatMap(name => /ui\/presets\/([\w-]+)\.css$/.exec(name)?.[1] ?? []))].sort((a, b) => Number(b === 'neutral') - Number(a === 'neutral') || a.localeCompare(b))
        for (const look of presets) {
          const face = /--ui-font-sans:\s*"([^"]+)"/.exec(readFileSync(join(root, 'ui', 'presets', `${look}.css`), 'utf8'))?.[1]
          const fonts = readFileSync(join(root, 'ui', 'fonts', `${look}.css`), 'utf8')
          // The last file of a family is its Latin one (ui/tokens.md, Fonts).
          const file = [...fonts.matchAll(/font-family:\s*"([^"]+)"[\s\S]*?url\("\.\/([^"]+)"\)/g)].filter(([, family]) => family === face).at(-1)?.[2]
          files[look] = [href(`ui/presets/${look}.css`)!, href(`ui/fonts/${look}.css`), file && href(`ui/fonts/${file}`)] as Files[string]
        }
        if (presets.length === 0) throw new Error('first-paint: no preset in the bundle')
        const samples = samplesOf(readFileSync(join(root, 'demo', 'src', 'samples', 'index.ts'), 'utf8'))
        return [{ tag: 'script', children: headScript(base, { looks: presets, samples, home: applications(samples).map(sample => sample.id) }, files), injectTo: 'head' }]
      },
    },
  }
}
