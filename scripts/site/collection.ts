// Everything the published files are made of, read once: the cards with their contracts, the looks,
// the sample applications, the commit and the versions of the npm packages.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { looks, type Look } from '../../demo/src/looks'
import { samples } from '../../demo/src/samples'
import type { SampleEntry } from '../../demo/src/samples/sample'
import { addressOf, repository } from '../../demo/src/site/files/prompts'
import { readCards, readContract, type Contract } from '../cards'

/** What is written, by its address below the site's root. */
export type Files = Map<string, string | Uint8Array>

export interface Collection {
  root: string
  commit: string
  /** Every card, patterns included, in the order of the index. */
  cards: Contract[]
  looks: readonly Look[]
  samples: readonly SampleEntry[]
  /** `vue-router` as `vue-router@^5.4.0`: the version this collection is tested with. */
  versions: ReadonlyMap<string, string>
}

export function readCollection(root: string, commit = commitOf(root)): Collection {
  const cards = readCards(root)
  const { dependencies } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { dependencies: Record<string, string> }
  return {
    root, commit, looks, samples,
    cards: cards.map(card => readContract(root, card, cards)),
    versions: new Map(Object.entries(dependencies).map(([name, version]) => [name, `${name}@${version}`])),
  }
}

function commitOf(root: string): string {
  return execFileSync('git', ['rev-parse', '--short=9', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
}

/** A piece somebody copies: every card but a pattern. */
export const isPiece = (card: Contract): boolean => card.tier !== 'pattern'

export const read = (collection: Collection, path: string): string => readFileSync(join(collection.root, path), 'utf8')

/**
 * A Markdown text of the repository as it reads on the site: links lead to the published page, or to
 * the source where there is none, and the numbers of design decisions are gone. What stands in code
 * is shown as it is written: a link in it belongs to somebody's application.
 */
export function published(collection: Collection, text: string, path: string, address: string): string {
  const pages = new Map(collection.cards.map(card => [card.path, `${addressOf(card)}.md`]))
  return withoutNumbers(text)
    .replace(/```[\s\S]*?```|`[^`\n]+`|\]\(([^)\s]+)\)/g, (link, to?: string) => {
      if (to === undefined || /^(https?:|#|mailto:)/.test(to)) return link
      const [file = '', hash] = to.split('#')
      const target = posix.normalize(posix.join(posix.dirname(path), file))
      if (!existsSync(join(collection.root, target))) throw new Error(`${path}: leads to ${target}, which is not there`)
      const page = pages.get(target)
      return `](${page === undefined ? sourceOf(collection, target) : relative(address, page)}${hash === undefined ? '' : `#${hash}`})`
    })
}

/** Without the numbers of the design decisions of this repository, "(D41, D42)": nobody out here can look them up. */
export const withoutNumbers = (text: string): string => text
  .replace(/ *\((?:livewire |auth )?D\d+(?:(?:,| and| to) (?:livewire )?D\d+)*\)/g, '')
  .replace(/[,;] (?:livewire |auth )?D\d+(?:, D\d+)*(?=[),;:. ]|$)/gm, '')
  .replace(/\((?:livewire |auth )?D\d+[,;:] /g, '(')
  .replace(/\b(livewire|auth) D\d+/g, '$1')

/** The same for code: only what its comments say, never an expression or a text of the application. */
export const withoutNumbersInComments = (code: string): string => code
  .replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/[^\n]*/g, part => (/^(\/|<!--)/.test(part) ? withoutNumbers(part) : part))

/** A file of the repository as plain text, or a folder, at the commit the site was built from. */
export function sourceOf(collection: Collection, path: string): string {
  return /\.\w+$/.test(path) ? `${repository.replace('github.com', 'raw.githubusercontent.com')}/${collection.commit}/${path}` : `${repository}/tree/${collection.commit}/${path}`
}

/** From one address of the site to another, as a link writes it. */
export function relative(from: string, to: string): string {
  return posix.relative(posix.dirname(`/${from}`), `/${to}`)
}
