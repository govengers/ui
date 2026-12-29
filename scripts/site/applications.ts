// The page of a sample application for an agent: every view with its address, the pattern it shows, the
// pieces behind it and the file to read, then the data it stands on. What each view shows and where one
// thing is done comes from the guide beside the application (`demo/src/samples/<id>.md`); one without a
// guide is read from its routes, its messages and the imports of its views.

import { existsSync, readFileSync } from 'node:fs'
import { basename, join, posix } from 'node:path'
import { plugin } from 'bun'
import type { RouteRecordRaw } from 'vue-router'
import type { Sample, SampleEntry } from '../../demo/src/samples/sample'
import type { FieldMeta } from '../../demo/src/fake/query'
import { addressOf, applicationPrompt, home } from '../../demo/src/site/files/prompts'
import { importsOf } from '../contract'
import { sections } from '../markdown'
import { isPiece, read, relative, sourceOf, type Collection } from './collection'

/** One read of an agent, in bytes: a sample has eight views and more, and says of each what to learn from it. */
export const applicationBudget = 12 * 1024

export interface View {
  /** Inside the application: `/orders/:id`. */
  path: string
  title: string
  /** Its file in the repository; a page recipe where the application shows one as it is. */
  file: string
  /** The cards of the pieces it is made of. */
  pieces: string[]
}
export interface Application { entry: SampleEntry; views: View[]; sample: Sample }

/** Only routes, messages and tables are asked for, so a component need not be compiled. */
export function stubComponents(): void {
  plugin({ name: 'vue-stub', setup: (build) => void build.onLoad({ filter: /\.vue$/ }, () => ({ contents: 'export default {}', loader: 'js' })) })
}

export async function readApplication(collection: Collection, entry: SampleEntry): Promise<Application> {
  const { default: sample } = await entry.load()
  const folder = `demo/src/samples/${entry.id}`
  const views = flat(sample.routes).flatMap(({ path, route }): View[] => {
    const written = /import\(\s*["'](.+?)["']/.exec(String(route.component ?? ''))?.[1]
    // What catches every other address is no view of its own.
    if (written === undefined || path.includes('(.*)')) return []
    const file = fileOf(collection, folder, posix.normalize(posix.join(folder, written)))
    return [{ path, title: titleOf(sample, route, file), file, pieces: piecesOf(collection, file, folder) }]
  })
  return { entry, sample, views }
}

function flat(routes: readonly RouteRecordRaw[], above = ''): { path: string; route: RouteRecordRaw }[] {
  return routes.flatMap(route => {
    const path = route.path.startsWith('/') ? route.path : posix.join(above || '/', route.path)
    return [...(route.component ? [{ path: path.replace(/(.)\/$/, '$1'), route }] : []), ...flat(route.children ?? [], path)]
  })
}

/** The import may be written in a file of the sample's folder that is not its root (`routes/index.ts`). */
function fileOf(collection: Collection, folder: string, guess: string): string {
  if (existsSync(join(collection.root, guess))) return guess
  const [found] = [...new Bun.Glob(`**/${basename(guess)}`).scanSync(join(collection.root, folder))]
  return found === undefined ? guess : `${folder}/${found}`
}

/** `meta.title` is a key of the messages; without it the route's name says what it is, or its file. */
function titleOf(sample: Sample, route: RouteRecordRaw, file: string): string {
  const key = route.meta?.['title']
  const said = typeof key === 'string' ? key.split('.').reduce<unknown>((at, part) => (at as Record<string, unknown> | undefined)?.[part], sample.messages.en) : undefined
  // Its name, then: of three letters it is an abbreviation (VAT).
  return typeof said === 'string' ? said : String(route.name ?? basename(file, '.vue')).split('.').map((part, index) => (part.length <= 3 ? part.toUpperCase() : index === 0 ? part[0]!.toUpperCase() + part.slice(1) : part)).join(', ')
}

/** Every piece the file imports, itself or through another file of the sample; a recipe counts as one. */
function piecesOf(collection: Collection, file: string, folder: string): string[] {
  const cards = new Map(collection.cards.filter(isPiece).flatMap(card => card.files.map(path => [path, card.name] as const)))
  const found = new Set<string>()
  const seen = new Set<string>()
  const visit = (path: string): void => {
    if (seen.has(path)) return
    seen.add(path)
    const piece = cards.get(path)
    if (piece !== undefined) { found.add(piece); return }
    if (!path.startsWith(folder)) return
    const code = [path, `${path}.ts`, `${path}/index.ts`].map(each => join(collection.root, each)).find(each => existsSync(each) && /\.\w+$/.test(each))
    if (code === undefined) return
    // Types draw nothing. A list of routes names every other view; what a view itself loads later is its own.
    const text = readFileSync(code, 'utf8').replace(/^import type [^;]*? from .*$/gm, '')
    for (const from of importsOf(code.endsWith('.ts') ? text.replace(/\bimport\(\s*['"][^'"]+['"]\s*\)/g, '') : text)) {
      if (!from.startsWith('.')) continue
      const target = posix.normalize(posix.join(posix.dirname(path), from))
      visit(cards.has(`${target}.ts`) ? `${target}.ts` : target)
    }
  }
  visit(file)
  return [...found].sort()
}

/** `status (draft, sent)`, `customerId (no sort)`, `body (search only)`. */
function described({ name, enum: values, filter, sort, search }: FieldMeta): string {
  const not = filter && sort ? undefined : filter ? 'no sort' : sort ? 'no filter' : search ? 'search only' : 'shown only'
  const said = [values?.join(', '), not].filter(each => each !== undefined).join('; ')
  return said === '' ? name : `${name} (${said})`
}

/** Of use for who changes the sample itself. */
const forItsOwners = ['Where a change goes']

/** The guide beside a sample as it reads here: its files below one address, each piece a link where it is named first. */
function guided(collection: Collection, id: string, link: (name: string) => string): { states: string; parts: string[] } | undefined {
  const path = `demo/src/samples/${id}.md`
  if (!existsSync(join(collection.root, path))) return undefined
  const text = read(collection, path)
  const pieces = new Set(collection.cards.filter(isPiece).map(({ name }) => name))
  const guides = new Map(collection.cards.filter(card => !isPiece(card)).map(card => [basename(card.path), addressOf(card)]))
  const here = (said: string): string => said.replace(/`([^`\n]+)`/g, (code, name: string) => {
    const guide = guides.get(basename(name))
    return pieces.has(name) ? link(name) : guide && /^(patterns\/)?[\w-]+\.md$/.test(name) ? `[${basename(guide)}](${relative(`apps/${id}.md`, `${guide}.md`)})` : code
  })
  return {
    states: /States of every view:[\s\S]*?\.(?=\n)/.exec(text)?.[0].replace(/\s+/g, ' ') ?? '',
    parts: [...sections(text)].filter(([title]) => title !== '' && !forItsOwners.includes(title)).map(([title, said]) => `## ${title}\n\n${here(said).trim()}`),
  }
}

export function applicationMarkdown(collection: Collection, { entry, sample, views }: Application): string {
  const address = `apps/${entry.id}.md`
  /** The views of one application share most of their pieces: the address of one stands where it is named first. */
  const linked = new Set<string>()
  const link = (name: string): string => {
    if (linked.has(name)) return name
    linked.add(name)
    const card = collection.cards.find(each => each.name === name)!
    return `[${name}](${relative(address, `${addressOf(card)}.md`)})`
  }
  const folder = `demo/src/samples/${entry.id}`
  const tables = Object.entries((sample.world?.fields ?? {}) as Record<string, readonly FieldMeta[]>)
  /** What the author says of the folders, as the first lines of its index. */
  const told = /^(?:\/\/.*\n)+/.exec(readFileSync(join(collection.root, folder, 'index.ts'), 'utf8'))?.[0].trim().split('\n').map(line => line.replace(/^\/\/ ?/, '')) ?? []
  const calls = Object.keys(sample.world?.calls ?? {}).filter(name => name !== 'undo')
  /** Without calls the rows a view shows are not those of the server: the application keeps them itself. */
  const kept = `keeps its rows and what is done with them in files of its own, named under Source`
  const guide = guided(collection, entry.id, link)
  const plain = ['Page', 'PageHeader', 'Button', 'Icon', 'Card', 'format', 'agent', 'now', 'place', 'modal', 'focus', 'submit', 'theme']
  return `${[
    `# ${entry.name}`,
    `> ${entry.job}`,
    `A sample application of govengers/ui with invented data that adds up. Open it: [${entry.name}](${home}app/${entry.id}/) in the look [${entry.look}](${relative(address, `looks/${entry.look}.md`)}); every other look works too (\`?look=slate\`).${guide ? ` ${guide.states}` : ''}`,
    ...(guide ? [`Read the source of a view when you build one like it, not all of them. A file named here is \`${sourceOf(collection, `${folder}/index.ts`).replace('index.ts', '<file>')}\`.`, ...guide.parts] : [
    '## Views',
    `Read the source of a view when you build one like it, not all of them. Pieces that stand on every view (${plain.slice(0, 5).join(', ')}, modules) are left out, the others are links where they are named first.`,
    views.map(view => {
      const pieces = view.pieces.filter(name => !plain.includes(name))
      const recipe = view.file.startsWith('pages/')
      return `- **${view.title}** \`${view.path}\`, ${recipe ? `the recipe ${link(basename(view.file, '.vue'))} as it is` : `[${basename(view.file)}](${sourceOf(collection, view.file)})`}${pieces.length > 0 && !recipe ? `: ${pieces.map(link).join(', ')}` : ''}`
    }).join('\n')]),
    '## Data',
    ...(tables.length > 0 ? [
      `The tables of its [world](${relative(address, 'patterns/working-without-a-backend.md')}), a server that runs in the browser. Fields a list can filter and sort by, unless one says otherwise:`,
      tables.map(([name, fields]) => `- \`${name}\`: ${fields.filter(field => field.name !== 'id').map(described).join(', ')}`).join('\n'),
      calls.length > 0 ? `Calls: ${calls.map(name => `\`${name}\``).join(', ')}.` : `No calls: ${entry.name} ${kept}.`,
      ...(calls.length > 0 && /\bstate\/|seed\.ts/.test(told.join(' ')) ? [`All other records ${entry.name} keeps itself, in the files named under Source.`] : []),
    ] : [`${entry.name} ${kept}.`]),
    '## Source',
    ...(told.length > 1 ? [`\`\`\`text\n${told.join('\n')}\n\`\`\``] : []),
    `[${folder}](${sourceOf(collection, folder)})${existsSync(join(collection.root, folder, 'README.md')) ? `, put together as its [README](${sourceOf(collection, `${folder}/README.md`)}) says` : ''}. Copy the pieces and recipes with \`copy.mjs\`; take from the views what your page needs and write your own texts and data.`,
    '## Prompt',
    `\`\`\`\n${applicationPrompt(entry)}\n\`\`\``,
  ].join('\n\n')}\n`
}
