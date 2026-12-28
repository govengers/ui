// The site's own Vite plugin: what `scripts/cards.ts` reads becomes modules a page can import.
//
//   virtual:pieces                      every piece in one line each (about 30 KB), and what is not here
//   virtual:previews                    the first example of each piece, to load
//   virtual:piece/<path>                everything on the page of one piece
//   virtual:example/<path>/<n>.vue      one example as a component
//   virtual:sources, virtual:source/<file>.code   the code of every file somebody may copy, coloured
//
// The types are in demo/src/site/pieces/virtual.d.ts. While the dev server runs, a changed card, demo
// or piece is read again.

import { readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'
import { groups } from '../cards'
import { collect, type Collection } from './data'
import { highlight, languageOf } from './highlight'

const own = /^\0?virtual:(pieces|previews|sources|piece\/|example\/|source\/)/
const load = (id: string): string => `() => import(${JSON.stringify(id)})`

export function pieces(root: string): Plugin {
  let read: Collection | undefined
  let base = '/'
  const collection = (): Collection => (read ??= collect(root, base))

  return {
    name: 'pieces',
    enforce: 'pre',
    configResolved(config) { base = config.base },
    resolveId(id) {
      // An example stays without the mark of a virtual module: the Vue plugin leaves marked ones alone.
      return !own.test(id) ? undefined : id.startsWith('virtual:example/') || id.startsWith('\0') ? id : `\0${id}`
    },
    load(id) {
      if (!own.test(id) || id.includes('?')) return undefined
      const [, kind, rest] = /^\0?virtual:([a-z]+)\/?(.*)$/.exec(id)!
      const all = collection()
      switch (kind) {
        case 'pieces': {
          const used = groups.filter(group => all.entries.some(entry => entry.group === group))
          return `export const pieces = ${JSON.stringify(all.entries)}\nexport const groups = ${JSON.stringify(used)}\nexport const missing = ${JSON.stringify(all.missing)}`
        }
        case 'previews':
          return `export const previews = {${all.entries.filter(({ preview }) => preview).map(({ path }) => `\n  ${JSON.stringify(path)}: ${load(`virtual:example/${path}/0.vue`)}`)}\n}\nexport const pages = {${all.entries.map(({ path }) => `\n  ${JSON.stringify(path)}: ${load(`virtual:piece/${path}`)}`)}\n}`
        case 'sources':
          return `export const sources = {${all.files.map(file => `\n  ${JSON.stringify(file)}: ${load(`virtual:source/${file}.code`)}`)}\n}`
        case 'piece': {
          const { examples, ...piece } = all.piece(rest!)
          return `export const piece = ${JSON.stringify(piece)}\nexport const examples = [${examples.map((example, index) => `{ ...${JSON.stringify(example)}, load: ${load(`virtual:example/${rest}/${index}.vue`)} }`)}]`
        }
        case 'example': {
          const [, path, index] = /^(.+)\/(\d+)\.vue$/.exec(rest!)!
          return all.example(path!, Number(index))
        }
        case 'source': {
          // The ending keeps Vite from reading the text of a .css or .vue file as one.
          const file = rest!.replace(/\.code$/, '')
          this.addWatchFile(join(root, file))
          return `export const html = ${JSON.stringify(highlight(readFileSync(join(root, file), 'utf8').trimEnd(), languageOf(file)))}`
        }
        default:
          return undefined
      }
    },
    hotUpdate({ file, modules }) {
      if (!/^(ui|pages|patterns)\//.test(relative(root, file))) return undefined
      read = undefined
      const { moduleGraph } = this.environment
      const made = [...moduleGraph.idToModuleMap.values()].filter(({ id }) => id && own.test(id) && !id.includes('?'))
      for (const module of made) moduleGraph.invalidateModule(module)
      // The piece itself changes in place; its card and its demo are read again by a new page.
      if (/\.(md|demo\.vue)$/.test(file) && made.length > 0) this.environment.hot.send({ type: 'full-reload' })
      return modules
    },
  }
}
