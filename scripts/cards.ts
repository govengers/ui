// The cards (D10): what each component, block, page and pattern says about itself in its front
// matter. `readCards` is the list the index, the demos in a browser, the site and the published files share;
// `readContract` in contract.ts reads one card, its code and its demo to the end.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { bullets, firstParagraph, frontMatter, links, list, repeated, sections } from './markdown'

export { readContract, type Contract } from './contract'
export { forProject, readExamples, source, type Example } from './examples'

export const tiers = ['primitive', 'layout', 'block', 'page', 'pattern'] as const
export type Tier = (typeof tiers)[number]

/** The groups of the site and of INDEX.md, in their order. A pattern belongs to Patterns by its tier. */
export const groups = ['Frame', 'Actions', 'Input', 'Lists', 'Figures', 'Overlays', 'Messages', 'Surfaces', 'Records', 'Conversation', 'Files', 'Agents', 'Accounts', 'Modules', 'Pages', 'Patterns'] as const
export type Group = (typeof groups)[number]

/** The longest `line:` a card may have. */
export const lineLimit = 110

export interface Card {
  name: string
  tier: Tier
  group: Group
  /** What it is, in one line of at most 110 characters. */
  line: string
  /** Words people say for it, the most telling first. */
  intent: string[]
  uses: string[]
  livewire: boolean
  status: 'draft' | 'ready'
  /** Slugs of knowledge/laws-of-ux notes the piece embodies (D54). */
  laws: string[]
  /** Path of the card relative to the repository root. */
  path: string
  /** Path of the .vue file next to the card, if there is one. */
  component?: string
  /** The folder in `scripts/` that comes along: code for Bun and Vite, which has no place among what a browser gets. */
  scripts?: string
  /** First paragraph after the heading. */
  summary: string
}

/** Every card, by tier and name. Throws one error that names every broken card, not only the first. */
export function readCards(root: string): Card[] {
  const files = ['ui', 'pages', 'patterns'].flatMap(dir => walk(join(root, dir)))
    .filter(file => file.endsWith('.md') && !file.endsWith('README.md'))
  const problems: string[] = []
  const cards = files.flatMap(file => {
    try { return [parseCard(root, file)] } catch (error) { problems.push((error as Error).message); return [] }
  })
  if (problems.length > 0) throw new Error(problems.join('\n'))
  return cards.sort((a, b) => tiers.indexOf(a.tier) - tiers.indexOf(b.tier) || a.name.localeCompare(b.name))
}

export function parseCard(root: string, file: string): Card {
  const path = relative(root, file)
  const parsed = frontMatter(readFileSync(file, 'utf8'))
  if (!parsed) throw new Error(`${path}: no front matter`)
  const { fields, body } = parsed
  const { name, line = '', status = 'draft' } = fields
  const tier = tiers.find(known => known === fields['tier'])
  const group = tier === 'pattern' ? 'Patterns' : groups.find(known => known === fields['group'] && known !== 'Patterns')
  const problems = [
    !name && 'name missing',
    !tier && `tier must be one of ${tiers.join(', ')}`,
    tier && !group && `group must be one of ${groups.filter(known => known !== 'Patterns').join(', ')}`,
    line === '' && `line missing: what it is, in at most ${lineLimit} characters`,
    line.length > lineLimit && `line has ${line.length} characters, at most ${lineLimit}`,
    /\bD\d+\b/.test(line) && 'line names a decision (Dnn), which says nothing to its reader',
    status !== 'draft' && status !== 'ready' && 'status must be draft or ready',
    tier && tier !== 'pattern' && !/^## Load$/m.test(body) && 'a piece card needs a "## Load" table (D53)',
    tier && tier !== 'pattern' && !/^## When to use it$/m.test(body) && 'a piece card needs "## When to use it", a list of at least one line',
    tier && tier !== 'pattern' && !/^## Use something else when$/m.test(body) && 'a piece card needs "## Use something else when", a condition per line with a link to the better piece',
    ...repeated(body).map(title => `"## ${title}" stands there twice: make one of them`),
  ].filter(problem => typeof problem === 'string')
  if (problems.length > 0) throw new Error(problems.map(problem => `${path}: ${problem}`).join('\n'))
  const vue = file.replace(/\.md$/, '.vue')
  return {
    name: name!,
    tier: tier!,
    group: group!,
    line,
    intent: list(fields['intent']),
    uses: list(fields['uses']),
    livewire: fields['livewire'] === 'true',
    status: status as Card['status'],
    laws: list(fields['laws']),
    path,
    ...(existsSync(vue) ? { component: relative(root, vue) } : {}),
    ...(fields['scripts'] ? { scripts: `scripts/${fields['scripts']}` } : {}),
    summary: firstParagraph(body),
  }
}

/** What one card says about another: a `uses` without a card, a law without a note, an alternative without a link, a link to no card. */
export function crossProblems(root: string, cards: readonly Card[]): string[] {
  const names = new Set(cards.map(card => card.name))
  const paths = new Set(cards.map(card => card.path))
  return cards.flatMap(card => {
    const parts = sections(readFileSync(join(root, card.path), 'utf8'))
    const target = (to: string): string => relative(root, join(root, dirname(card.path), to))
    const alternatives = bullets(parts.get('Use something else when'))
    return [
      ...card.uses.filter(name => !names.has(name)).map(name => `uses ${name}, which has no card`),
      ...card.laws.filter(law => !existsSync(join(root, 'knowledge/laws-of-ux', `${law}.md`))).map(law => `laws names ${law}, which has no note in knowledge/laws-of-ux/`),
      ...alternatives.filter(line => links(line).length === 0).map(line => `"Use something else when" names no piece: ${line}`),
      ...[...alternatives, ...bullets(parts.get('When to use it'))].flatMap(line => links(line)).filter(link => !paths.has(target(link.to))).map(link => `links ${link.to}, which is no card`),
    ].map(problem => `${card.path}: ${problem}`)
  })
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap(entry => {
    const path = join(dir, entry)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}
