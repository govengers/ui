// The Markdown of a piece, a page recipe or a pattern: its card, made for somebody without this
// repository. `## Load`, which speaks of files here, becomes `## Copy`; the first example of the
// demo that runs outside the demonstrator stands under it.

import { addressOf, home } from '../../demo/src/site/files/prompts'
import { source, type Contract } from '../cards'
import { isPiece, published, read, type Collection } from './collection'

/** What one read of an agent may cost. */
export const pageBudget = 16 * 1024

/** The sections of a card in the order of its page; what is not named here follows in the card's own order. */
const first = ['When to use it', 'Use something else when']

export function pieceMarkdown(collection: Collection, card: Contract): string {
  const address = `${addressOf(card)}.md`
  const { '': _about, Load: _load, ...sections } = card.sections
  const section = (title: string): string[] => (sections[title] ? [`## ${title}`, sections[title]] : [])
  const rest = Object.keys(sections).filter(title => !first.includes(title))
  const body = [
    `# ${card.name}`,
    `> ${card.line}`,
    card.about,
    ...first.flatMap(section),
    ...(isPiece(card) ? [copy(collection, card)] : []),
  ]
  const example = isPiece(card) ? exampleOf(card) : []
  const page = (parts: readonly string[]): string => `${published(collection, [...body, ...parts, ...rest.flatMap(section)].filter(Boolean).join('\n\n'), card.path, address)}\n`
  const whole = page(example)
  return Buffer.byteLength(whole) <= pageBudget ? whole : page([])
}

/** `## Copy`: the command, and what somebody without it does. */
function copy(collection: Collection, card: Contract): string {
  if (card.files.length === 0) return `## Copy\n\nNothing to do: every project has it from its start, as part of [foundation.json](${home}r/foundation.json).`
  const before = card.order.filter(name => name !== card.name)
  const packages = card.packages.filter(name => name !== 'vue')
  return [
    '## Copy',
    `\`node copy.mjs ${card.name}\` ([copy.mjs](${home}copy.mjs)) in the folder with \`package.json\` writes the files, adds missing tokens and texts, and prints what is left to do.`,
    [
      `- Files: ${card.files.map(file => `\`src/${file}\``).join(', ')}. By hand: [${card.name}.json](${home}r/${card.name}.json).`,
      `- Copied first, in this order: ${before.length === 0 ? 'nothing' : before.join(', ')}.`,
      `- npm: ${packages.length === 0 ? 'nothing but `vue`' : packages.map(name => `\`${collection.versions.get(name) ?? name}\``).join(', ')}.`,
      `- Data: ${card.livewire ? `live, through descriptors from \`@/api/api\`. Without a server: [Working without a backend](${home}patterns/working-without-a-backend.md).` : 'plain props.'}`,
    ].join('\n'),
  ].join('\n\n')
}

/** The first example a project can paste. */
function exampleOf(card: Contract): string[] {
  const example = card.examples.find(each => !each.demoOnly)
  return example === undefined ? [] : [`## Example: ${example.title}`, `\`\`\`vue\n${source(example).trim()}\n\`\`\``]
}

/** The texts of the cards themselves, for a search over what the site says. */
export const cardText = (collection: Collection, card: Contract): string => read(collection, card.path)
