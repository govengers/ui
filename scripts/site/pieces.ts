// The Markdown of a piece, a page recipe or a pattern: its card, made for somebody without this
// repository. `## Load`, which speaks of files here, becomes `## Copy`; the first example of the
// demo that runs outside the demonstrator stands under it.

import { posix } from 'node:path'
import { compileTemplate } from 'vue/compiler-sfc'
import { addressOf, home } from '../../demo/src/site/files/prompts'
import { forProject, source, type Contract, type Example } from '../cards'
import { besides, importsOf } from '../contract'
import { isPiece, published, read, type Collection } from './collection'
import { foundationName } from './registry'

/** What one read of an agent may cost. */
export const pageBudget = 18 * 1024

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
    ...(card.usual.includes('```') ? [`## The usual call\n\n${excerptOf(collection, card)}${alsoFor(collection, card, card.usual)}${card.usual}`] : []),
  ]
  const example = isPiece(card) ? exampleOf(card).map((part, index) => (index === 1 ? alsoFor(collection, card, part) + part : part)) : []
  const page = (parts: readonly string[]): string => `${published(collection, [...body, ...parts, ...rest.flatMap(section)].filter(Boolean).join('\n\n'), card.path, address)}\n`
  const whole = page(example)
  return Buffer.byteLength(whole) <= pageBudget ? whole : page([])
}

/** `## Copy`: the command, and what somebody without it does. */
function copy(collection: Collection, card: Contract): string {
  if (card.files.length === 0) return `## Copy\n\nNothing to do: every project has it from its start, as part of [foundation.json](${home}r/foundation.json).`
  const before = [foundationName, ...card.order.filter(name => name !== card.name)]
  // Those of what it needs, too: by hand nobody else says them.
  const packages = [...new Set(['vue-i18n', ...[card, ...collection.cards.filter(({ name }) => before.includes(name))].flatMap(each => each.packages)])].filter(name => name !== 'vue').sort()
  return [
    '## Copy',
    `\`bun copy.ts ${card.name}\` ([copy.ts](${home}copy.ts)) in the folder with \`package.json\` writes the files, adds missing tokens and texts, and prints what is left to do.`,
    [
      `- Files: ${filesOf(card)}. By hand: [${card.name}.json](${home}r/${card.name}.json).`,
      before.length > 12 ? `- Copied first: ${before.length} others it stands on, \`meta.order\` of that file names them.` : `- Copied first, in this order: ${before.join(', ')}.`,
      `- npm: ${packages.map(name => `\`${collection.versions.get(name) ?? name}\``).join(', ')}.`,
      ...dataOf(collection, card),
      ...(card.tier === 'page' && card.laws.length > 0 ? [`- Review with: the questions of ${card.laws.map(law => `\`${law}\``).join(', ')} in \`docs/ui/knowledge/laws-of-ux/\`, which a project made with \`start\` has.`] : []),
    ].join('\n'),
  ].join('\n\n')
}

/** Each folder once and the names in it. */
function filesOf({ files, scripts }: Contract): string {
  const folder = posix.dirname(files[0]!)
  const beside = files.filter(file => scripts !== undefined && file.startsWith(`${scripts}/`))
  const own = files.filter(file => !beside.includes(file))
  const named = (place: string, from: string, names: readonly string[]): string => `in \`${place}/\` ${names.map(name => name.slice(from.length + 1)).join(', ')}`
  const pieces = own.length > 1 && own.every(file => file.startsWith(`${folder}/`)) ? named(`src/${folder}`, folder, own) : own.map(file => `\`src/${file}\``).join(', ')
  return beside.length > 0 ? `${pieces}, and ${named(scripts!, scripts!, beside)}` : pieces
}

/** Where the data comes from, and that the live client has to be there, also for a piece that takes only its types. */
function dataOf(collection: Collection, card: Contract): string[] {
  // Signing in is what the server in the browser cannot do.
  const without = card.order.includes('session') ? 'It needs a server with govengers/auth' : `Without a server: [Working without a backend](${home}patterns/working-without-a-backend.md)`
  if (card.livewire) return [`- Data: live, over the client in \`src/api/\`. ${card.sections['With livewire'] ? '"With livewire" below says what to hand over' : card.tier === 'page' ? 'The command names the reads and calls it makes' : card.props.length > 0 ? 'What to hand over stands with its props' : 'How stands below'}. Not begun with \`start\`: first [the plugin](${home}patterns/adding-to-an-app-that-exists.md). ${without}.`]
  if (needsClient(collection, card)) return [`- Data: its own props, but its code imports from \`src/api/\`, which has to be there: from the generator of govengers/livewire${card.order.includes('session') ? '' : ', or \`bun copy.ts mock-server\`'}. ${without}.`]
  return card.props.length > 0 ? ['- Data: plain props.'] : []
}

/** Something that is copied with a piece imports the live client, if only for a type. */
export const needsClient = (collection: Collection, card: Contract): boolean =>
  collection.cards.filter(({ name }) => card.order.includes(name)).some(({ files }) => files.some(file => importsOf(read(collection, file)).some(from => from.startsWith('@/api/'))))

/** A usual call that is a template alone: the names in it that somebody who pastes it has to have, or it compiles to nothing that works. */
function excerptOf(collection: Collection, { usual }: Contract): string {
  const names = namesOf(usual)
  const own = names.filter(name => !['t', 'locale'].includes(name) && !client.includes(name) && !moduleOf(collection, name))
  const shared = [...new Set(names.flatMap(name => (client.includes(name) ? '@/api/api' : pathOf(moduleOf(collection, name)) ?? [])))]
  const said = [
    ...(own.length > 0 ? [`${listed(own)} ${own.length > 1 ? 'are' : 'is'} your page's`] : []),
    ...shared.map(path => ({ path, each: names.filter(name => (client.includes(name) ? '@/api/api' : pathOf(moduleOf(collection, name))) === path) })).map(({ path, each }) => `${listed(each)} ${each.length > 1 ? 'are' : 'is'} from \`${path}\``),
    ...(names.includes('t') ? [`\`t\`${names.includes('locale') ? ' and `locale` are' : ' is'} from \`useI18n()\``] : []),
  ]
  return said.length === 0 ? '' : `An excerpt: ${said.join(', ')}.\n\n`
}

/** What `@/api/api` gives. */
const client = ['live', 'calls', 'uploads', 'downloads']
/** The module of the collection that has a function of that name: `format` for `formatDate`. */
const moduleOf = (collection: Collection, name: string): Contract | undefined =>
  collection.cards.find(({ component, files }) => component === undefined && files.length > 0 && new RegExp(`export (?:async )?(?:function|const) ${name}\\b`).test(read(collection, files[0]!)))
const pathOf = (card: Contract | undefined): string | undefined => card && `@/${card.files[0]!.replace(/\.ts$/, '')}`

/** What a template without a script reads and does not say itself: `rows`, not the `row` of a `v-for`. */
function namesOf(usual: string): string[] {
  const [, template] = /```vue\n([\s\S]*?)```/.exec(usual) ?? []
  if (template === undefined || template.includes('<script')) return []
  const { code, errors } = compileTemplate({ source: template, id: 'excerpt', filename: 'excerpt.vue', compilerOptions: { prefixIdentifiers: true, expressionPlugins: ['typescript'] } })
  return errors.length > 0 ? [] : [...new Set([...code.matchAll(/_ctx\.([a-zA-Z]\w*)/g)].map(([, name]) => name!))]
}

const listed = (names: readonly string[]): string => names.map(name => `\`${name}\``).join(', ').replace(/, (`[^`]+`)$/, ' and $1')

/** The command for code that is made with more pieces than the copy brings; one that a card names itself is not said twice. */
function alsoFor(collection: Collection, card: Contract, code: string): string {
  const also = [...new Set([...besides(card, code, collection.cards), ...namesOf(code).flatMap(name => moduleOf(collection, name)?.name ?? []).filter(name => !card.order.includes(name))])]
  return also.length === 0 ? '' : `It takes more pieces: \`bun copy.ts ${[card.name, ...also].join(' ')}\`.\n\n`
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

export function pasteable({ name, props, examples }: Contract): Example | undefined {
  // A dialog that stands open in the page is a picture of one: nobody learns from it how to open and close it.
  const previews = props.filter(({ of, meaning }) => !of && /\bpreviews?\b/.test(meaning)).map(({ name: prop }) => prop)
  const isPreview = ({ template }: Example): boolean => [...template.matchAll(new RegExp(`<${name}\\b((?:[^>"']|"[^"]*"|'[^']*')*)>`, 'g'))].some(([, attributes]) => previews.some(prop => new RegExp(`(?:^|\\s):?${prop}(?=[\\s=/]|$)`).test(attributes!.replace(/"[^"]*"/g, '""'))))
  const usable = examples.filter(example => !example.demoOnly && !isPreview(example))
  const size = (example: Example): number => source(example).length
  return usable.find(example => size(example) <= exampleBudget) ?? [...usable].sort((a, b) => size(a) - size(b))[0]
}

/** The code of that example, for `just template-check`: it compiles in a fresh project. So does a usual call that is written over live data; the others are excerpts. */
export const exampleCode = (card: Contract): string[] =>
  [card.usual.includes("from '@/api/api'") ? card.usual : '', ...exampleOf(card)].flatMap(text => [...text.matchAll(/```vue\n([\s\S]*?)```/g)].map(([, code]) => code!)).filter(code => code.includes('<script'))
