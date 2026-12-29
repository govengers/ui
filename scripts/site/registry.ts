// The files of a piece as JSON, in shadcn's registry-item schema (ui.shadcn.com/schema), so that
// any tool which reads that can read this. What it has no field for stands in `meta`: the whole
// copy order, the tokens the files read, the texts they say. copy.ts works from these (scripts/copy/item.ts).

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { addressOf, home, repository } from '../../demo/src/site/files/prompts'
import { clientImports } from '../client'
import type { Item } from '../copy/item'
import { foundation, type Contract, type Message } from '../contract'
import { fontFiles } from '../fonts'
import { startPage, type Look } from '../../demo/src/looks'
import { stillMissing } from '../not-here'
import { lookData } from './looks'
import { withoutNumbers, withoutNumbersInComments } from '../numbers'
import { isPiece, read, type Collection, type Files } from './collection'

const schema = 'https://ui.shadcn.com/schema/registry-item.json'
export const foundationName = 'foundation'

/** Every item but those of a whole project (project.ts). */
export function registry(collection: Collection): Item[] {
  return [foundationItem(collection), ...collection.looks.map(look => lookItem(collection, look)), ...collection.cards.filter(isPiece).filter(card => card.files.length > 0).map(card => pieceItem(collection, card))]
}

export function pieceItem(collection: Collection, card: Contract): Item {
  return item(collection, {
    name: card.name, description: card.line, categories: [card.group.toLowerCase()], page: `${addressOf(card)}.md`,
    packages: card.packages, uses: [foundationName, ...card.uses], files: card.files,
    meta: { tier: card.tier, intent: card.intent, livewire: card.livewire, order: [foundationName, ...card.order], tokens: card.tokens, messages: textsOf(card.messages) },
  })
}

function foundationItem(collection: Collection): Item {
  return item(collection, {
    name: foundationName, description: 'Tokens, base styles, movements and the texts of the pieces: what a project has before the first piece', categories: ['project'], page: 'ui/tokens.md',
    packages: ['vue-i18n'], files: [...foundation],
  })
}

/** A preset with its letters; the font files are assets. */
function lookItem(collection: Collection, look: Look): Item {
  const { preset } = look
  const css = `ui/fonts/${preset}.css`
  const folders = existsSync(join(collection.root, css)) ? [...new Set(fontFiles(read(collection, css)).map(file => posix.dirname(file)))] : []
  // In one order on every disk: the same commit gives the same files.
  const beside = folders.flatMap(folder => readdirSync(join(collection.root, 'ui/fonts', folder)).sort().map(file => posix.join('ui/fonts', folder, file)))
  return item(collection, {
    name: `look-${preset}`, description: `The look ${preset}: colours, shapes, movement and letters`, categories: ['looks'], page: `looks/${preset}.md`,
    uses: [foundationName], files: [`ui/presets/${preset}.css`, ...(folders.length > 0 ? [css] : []), ...beside.filter(file => file.endsWith('.txt'))],
    meta: { order: [foundationName, `look-${preset}`], fill: fillOf(collection, look), assets: beside.filter(file => !file.endsWith('.txt')).map(path => ({ path, target: `~/src/${path}`, address: `${home}r/${path}` })) },
  })
}

/** What a project's files say about its look. */
function fillOf(collection: Collection, look: Look): Record<string, string> {
  const { letters: { text, headings, code } } = lookData(collection, look)
  return { LAYOUT: look.shell, START: startPage(look), LIST: look.list, SUITS: look.suits, LETTERS: [...new Set([text, headings, code])].join(', ') }
}

export interface Given {
  name: string
  description: string
  categories: string[]
  page: string
  packages?: readonly string[]
  tools?: readonly string[]
  uses?: readonly string[]
  /** Paths in the repository, or with a place of their own in the project. */
  files: readonly (string | { path: string; target: string; content?: string })[]
  meta?: Partial<Item['meta']>
}

export function item(collection: Collection, given: Given): Item {
  const versioned = (names: readonly string[]): string[] => names.map(name => collection.versions.get(name) ?? name)
  return {
    $schema: schema,
    name: given.name,
    type: 'registry:item',
    title: given.name,
    description: given.description,
    categories: given.categories,
    dependencies: versioned(given.packages ?? []),
    ...(given.tools ? { devDependencies: versioned(given.tools) } : {}),
    registryDependencies: (given.uses ?? []).map(name => `${home}r/${name}.json`),
    files: given.files.map(file => {
      const { path, target, content = read(collection, path) } = typeof file === 'string' ? { path: file, target: file.startsWith('scripts/') ? file : `src/${file}` } : { ...file }
      return { path, type: 'registry:file', target: `~/${target}`, content: stamped(inProject(content, path), path, `${given.name} @ ${collection.commit}`) }
    }),
    docs: `${home}${given.page}`,
    meta: { commit: collection.commit, page: given.page, intent: [], livewire: false, order: [given.name], tokens: [], messages: {}, ...given.meta },
  }
}

/** Where a copy came from, as its first line. */
export function stamped(content: string, path: string, from: string): string {
  if (path.endsWith('.vue')) return `<!-- govengers/ui ${from} -->\n${content}`
  if (path.endsWith('.ts')) return `// govengers/ui ${from}\n${content}`
  return path.endsWith('.css') ? `/* govengers/ui ${from} */\n${content}` : content
}

/** A file as a project gets it: the line a recipe brings for a project takes the place of the demonstrator's import under it. */
export function inProject(content: string, path: string): string {
  const text = path.endsWith('.md') ? withoutNumbers(content) : withoutNumbersInComments(content)
  // Beside `src/` it is one folder further to the pieces.
  if (path.startsWith('scripts/')) return text.replaceAll("from '../../ui/", "from '../../src/ui/")
  return text.replace(/^\/\/ In a project: (import .*)\n.*from '@\/fake\/api'.*\n/gm, (_, statement: string) => `${clientImports(statement)}\n`)
}

export const textsOf = (messages: readonly Message[]): Item['meta']['messages'] => Object.fromEntries(messages.map(({ key, en, de }) => [key, { en, de }]))

/** `r/registry.json` and one file per item, with the font files beside them. */
export function registryFiles(collection: Collection, items: readonly Item[]): Files {
  const files: Files = new Map()
  const list = items.map(({ name, type, description, categories, meta: { page, intent, livewire } }) => ({ name, type, description, categories, meta: { page, livewire, intent } }))
  files.set('r/registry.json', `${JSON.stringify({ $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'govengers-ui', homepage: home, meta: { commit: collection.commit, repository, missing: stillMissing(collection.cards) }, items: list })}\n`)
  for (const each of items) {
    files.set(`r/${each.name}.json`, `${JSON.stringify(each, null, 1)}\n`)
    for (const asset of each.meta.assets ?? []) files.set(asset.address.slice(home.length), readFileSync(join(collection.root, asset.path)))
  }
  return files
}
