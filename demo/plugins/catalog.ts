// `virtual:catalog`: what the site knows of every piece before a line of it is loaded, read from the
// cards at build time, and the colours of every look for its small picture. The types stand in
// demo/src/site/catalog.d.ts.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { groups, readCards, type Card } from '../../scripts/cards'
import { readTokens, resolve } from '../../scripts/contrast'
import { notHere, stillMissing } from '../../scripts/not-here'
import type { Elsewhere, LookColours, Piece } from '../src/site/catalog-types'
import { madeOf } from './made'

/** The address of a card on the site: the folder of a piece, the file of a module or a pattern. */
const addressOf = (card: Card): string => `/${card.path.replace(/\.md$/, '').replace(/([^/]+)\/\1$/, '$1')}`

export function pieces(root: string): Piece[] {
  return readCards(root)
    .map(card => ({ name: card.name, to: addressOf(card), group: card.group, line: card.line, intent: card.intent, live: card.livewire }))
    .sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || a.name.localeCompare(b.name))
}

/** What people look for and do not find, with the pieces the advice names. */
export function elsewhere(root: string): Elsewhere[] {
  const cards = readCards(root)
  return stillMissing(cards, notHere).map(({ words, use }) => ({
    words, use: use.replaceAll('`', ''),
    pieces: [...use.matchAll(/`([\w-]+)`/g)].map(([, name]) => name!).filter(name => cards.some(card => card.name === name)),
  }))
}

const samplesAt = (root: string): string => join(root, 'demo', 'src', 'samples')
const sampleFiles = (root: string, id: string): string[] => readdirSync(join(samplesAt(root), id), { recursive: true, encoding: 'utf8' }).filter(file => /(?<!\.test)\.(vue|ts)$/.test(file)).map(file => join(samplesAt(root), id, file))
const sampleIds = (root: string): string[] => readdirSync(samplesAt(root)).filter(name => existsSync(join(samplesAt(root), name, 'index.ts')))

/** The pieces each sample application imports, the most used first: read from its code, so it stays true. A component that has no card is a part of the piece in whose folder it stands: MarkdownEditor of Markdown. */
export function madeWith(root: string): Record<string, string[]> {
  const names = new Set(readCards(root).map(card => card.name))
  return Object.fromEntries(sampleIds(root).map(id => {
    const count = new Map<string, number>()
    for (const file of sampleFiles(root, id)) for (const [, folder, component] of readFileSync(file, 'utf8').matchAll(/\/(?:ui|pages)\/(?:\w+\/)*(\w+)\/(\w+)\.vue['"`]/g)) {
      const name = [component!, folder!].find(each => names.has(each))
      if (name !== undefined) count.set(name, (count.get(name) ?? 0) + 1)
    }
    return [id, [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name)]
  }))
}

const parts = { ground: '--ui-bg', surface: '--ui-surface', line: '--ui-border', ink: '--ui-ink', muted: '--ui-muted', accent: '--ui-accent', nav: '--ui-nav', current: '--ui-nav-current', here: '--ui-on-nav-current', chrome: '--ui-chrome' } as const

/** The colours of a look as `light-dark()` pairs, so a picture of it is right in both themes, and its corners. */
export function lookColours(root: string): Record<string, LookColours> {
  const directory = join(root, 'ui', 'presets')
  const base = readFileSync(join(root, 'ui', 'tokens.css'), 'utf8')
  const hex = (rgb: readonly number[]): string => `#${rgb.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
  return Object.fromEntries(readdirSync(directory).filter(file => file.endsWith('.css')).map(file => {
    const tokens = readTokens(`${base}\n${readFileSync(join(directory, file), 'utf8')}`)
    // The plate of the current entry lies on the navigation; without one it has the colour of that.
    const pair = (name: string): string => `light-dark(${(['light', 'dark'] as const).map(scheme => hex(resolve(tokens, name, scheme, resolve(tokens, name === parts.current ? '--ui-nav' : '--ui-bg', scheme)))).join(', ')})`
    // A card of 28px at three tenths: enough to tell the round looks from the square ones.
    const round = `${Number((Number.parseFloat(tokens.get('--ui-radius-card') ?? '0') * 0.3).toFixed(1))}px`
    return [file.replace('.css', ''), { round, ...Object.fromEntries(Object.entries(parts).map(([part, name]) => [part, pair(name)])) } as unknown as LookColours]
  }))
}

export function catalogSource(root: string): string {
  return [
    `export const pieces = ${JSON.stringify(pieces(root))}`,
    `export const elsewhere = ${JSON.stringify(elsewhere(root))}`,
    `export const madeWith = ${JSON.stringify(madeWith(root))}`,
    `export const lookColours = ${JSON.stringify(lookColours(root))}`,
  ].join('\n')
}

/** The Vite plugin; the tests get the same module from scripts/test/setup.ts. */
export function catalog(root: string): Plugin {
  const id = '\0virtual:catalog'
  return {
    name: 'catalog',
    resolveId: (source: string) => (source === 'virtual:catalog' ? id : undefined),
    ...madeOf(root, /^((ui|pages|patterns)\/.*\.md|ui\/(tokens|presets\/[\w-]+)\.css|demo\/src\/samples\/[\w-]+\/.*\.(vue|ts))$/, asked => (asked === id ? catalogSource(root) : undefined)),
  }
}
