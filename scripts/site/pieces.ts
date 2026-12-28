// The Markdown of a piece, a page recipe or a pattern: its card, made for somebody without this
// repository. `## Load`, which speaks of files here, becomes `## Copy`; the first example of the
// demo that runs outside the demonstrator stands under it.

import { addressOf, home } from '../../demo/src/site/files/prompts'
import { forProject, source, type Contract, type Example } from '../cards'
import { isPiece, published, read, type Collection } from './collection'

/** What one read of an agent may cost. */
export const pageBudget = 16 * 1024

/** An example longer than this costs more than it says: a shorter one of the demo takes its place. */
const exampleBudget = 4500

/** The sections of a card in the order of its page; what is not named here follows in the card's own order. */
const first = ['When to use it', 'Use something else when']

export function pieceMarkdown(collection: Collection, card: Contract): string {
  const address = `${addressOf(card)}.md`
  const { '': _about, Load: _load, ...sections } = card.sections
  const section = (title: string): string[] => (sections[title] ? [`## ${title}`, sections[title]] : [])
  const rest = Object.keys(sections).filter(title => !first.includes(title) && title !== 'Example')
  const body = [
    `# ${card.name}`,
    `> ${card.line}`,
    card.about,
    ...first.flatMap(section),
    // Without a call in it, what stands there is about copying.
    ...(isPiece(card) ? [copy(collection, card) + (card.usual && !card.usual.includes('```') ? `\n\n${card.usual}` : '')] : []),
    ...(card.usual.includes('```') ? [`## The usual call\n\n${card.usual}`] : []),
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
  // Those of what it needs, too: by hand nobody else says them.
  const packages = [...new Set([card, ...collection.cards.filter(({ name }) => before.includes(name))].flatMap(each => each.packages))].filter(name => name !== 'vue').sort()
  return [
    '## Copy',
    `\`node copy.mjs ${card.name}\` ([copy.mjs](${home}copy.mjs)) in the folder with \`package.json\` writes the files, adds missing tokens and texts, and prints what is left to do.`,
    [
      `- Files: ${card.files.map(file => `\`src/${file}\``).join(', ')}. By hand: [${card.name}.json](${home}r/${card.name}.json).`,
      `- Copied first, in this order: ${before.length === 0 ? 'nothing' : before.join(', ')}.`,
      `- npm: ${packages.length === 0 ? 'nothing but `vue`' : packages.map(name => `\`${collection.versions.get(name) ?? name}\``).join(', ')}.`,
      `- Data: ${card.livewire ? `live, through descriptors from \`@/api/api\`. Without a server: [Working without a backend](${home}patterns/working-without-a-backend.md).` : 'plain props.'}`,
      ...(card.tier === 'page' && card.laws.length > 0 ? [`- Review with: the questions of ${card.laws.map(law => `\`${law}\``).join(', ')} in \`docs/ui/knowledge/laws-of-ux/\`, which a project made with \`start\` has.`] : []),
    ].join('\n'),
  ].join('\n\n')
}

/**
 * The example of a page: the card's own `## Example`, for a piece whose demo shows it at work in this site; else the first
 * of the demo that a project can paste and that is not too long. A recipe is copied whole, and a card that writes the usual
 * call itself says more than a rare case of the demo: both take only what the demo begins with.
 */
function exampleOf(card: Contract): string[] {
  if (card.sections['Example']) return ['## Example', card.sections['Example']]
  const example = pasteable(card)
  return example === undefined || ((card.tier === 'page' || card.usual.includes('```vue')) && example !== card.examples[0]) ? [] : [`## Example: ${example.title}`, `\`\`\`vue\n${source(forProject(example)).trim()}\n\`\`\``]
}

export function pasteable({ examples }: Contract): Example | undefined {
  const usable = examples.filter(({ demoOnly }) => !demoOnly)
  const size = (example: Example): number => source(example).length
  return usable.find(example => size(example) <= exampleBudget) ?? [...usable].sort((a, b) => size(a) - size(b))[0]
}

/** The code of that example, for `just template-check`: it compiles in a fresh project. The usual call is an excerpt. */
export const exampleCode = (card: Contract): string | undefined => /```vue\n([\s\S]*?)```/.exec(exampleOf(card).at(-1) ?? '')?.[1]

/** The texts of the cards themselves, for a search over what the site says. */
export const cardText = (collection: Collection, card: Contract): string => read(collection, card.path)
