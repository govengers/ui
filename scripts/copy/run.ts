// The commands: pieces with all they need, a look, a new project. What they write comes as items
// (`r/<Name>.json` on the site); with a checkout the same items are made from its files.

import { resolve } from 'node:path'
import type { Item } from '../site/registry'
import { withIndex, withTexts, withTokens, type Texts } from './merge'
import { Project, type Copy } from './project'

export interface Source {
  /** The published site, for the addresses that are printed. */
  home: string
  item(name: string): Promise<Item | undefined>
  known(): Promise<Known>
  bytes(address: string): Promise<Uint8Array>
  /** A file of the collection as a commit had it, by its path there: what a copy without a record is compared with. */
  was(commit: string, path: string): Promise<string | undefined>
}

export interface Known {
  /** Every name with the words people say for it, and its group (`modules` for what pieces share). */
  items: { name: string; description: string; words: string[]; group: string }[]
  /** What there is no piece for, by the words of other collections, and what to take instead. */
  missing: { words: string[]; use: string }[]
}

/** With a value after it, and without. */
const valued = ['--to', '--as', '--name', '--from']
const plain = ['--livewire', '--update', '--dry', '--help', '-h']
/** What JavaScript keeps for itself: `case => ...` is no function. */
const reserved = new Set('arguments await break case catch class const continue debugger default delete do else enum eval export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield'.split(' '))

const help = `Copies pieces of govengers/ui into a Vue project.

  node copy.mjs <Name...>       components, blocks, page recipes, with all they need, into src/
  node copy.mjs start <look>    a new project: frame, look, letters, rules, a first page
  node copy.mjs look <look>     another look: its tokens and letters, and the base styles where they are missing
  node copy.mjs list [word]     every name, or those a word fits
  node copy.mjs pieces-base     base styles that stay inside the pieces, for an app that keeps styles of its own
  node copy.mjs mock-server     live data in the browser, for pieces that need it, without a server

  --to <folder>                 the project, this folder without it
  --as <one>,<many>             ListPage, DetailPage, Directory for your records: --as invoice,invoices
  --name <text>                 start: the product's name
  --livewire                    start: with sign-in and data from a govengers/livewire server
  --update                      bring copies up to date that nobody has changed; without a name every copy in src/ui/
  --dry                         say what would happen, write nothing

A file of yours is never overwritten. Pieces add their missing tokens, texts and index lines to src/ui/, start adds
what is missing to package.json, AGENTS.md, justfile and .gitignore and puts a file that differs beside yours as
<file>.new. --update takes a newer copy where the file is still as it was copied, and puts it beside yours where it is not.
`

export async function run(given: readonly string[], source: Source, print: (line: string) => void = console.log): Promise<number> {
  const flags = new Map<string, string>()
  const words: string[] = []
  for (let index = 0; index < given.length; index += 1) {
    const word = given[index]!
    if (valued.includes(word)) flags.set(word, given[index += 1] ?? '')
    else if (word.startsWith('-')) flags.set(word, 'yes')
    else words.push(word)
  }
  const unknown = [...flags.keys()].filter(flag => ![...valued, ...plain].includes(flag))
  const update = flags.has('--update')
  if ((words.length === 0 && !update) || flags.has('--help') || flags.has('-h') || unknown.length > 0) {
    print(unknown.length > 0 ? `unknown: ${unknown.join(' ')}\n\n${help}` : help)
    return unknown.length > 0 ? 1 : 0
  }
  if (flags.has('--as') && !/^[a-z]\w*,[a-z]\w*$/i.test(flags.get('--as')!)) { print('--as takes two words, one record and many of them: --as invoice,invoices'); return 1 }
  const kept = flags.get('--as')?.split(',').filter(word => reserved.has(word)) ?? []
  if (kept.length > 0) { print(`JavaScript keeps ${kept.join(' and ')} for itself. Nothing is written. Take a longer word, --as supportCase,supportCases for cases`); return 1 }
  const [command, look = ''] = words
  if (command === 'list') { await list(source, words.slice(1).join(' '), print); return 0 }
  const start = command === 'start'
  if ((start || command === 'look') && words.length !== 2) { print(`say which look: node copy.mjs ${command} ledger. They stand on ${source.home}looks.md`); return 1 }
  const shape = flags.has('--livewire') ? 'livewire' : 'prototype'
  const from = new Map<string, Item>()
  const project = new Project(resolve(flags.get('--to') ?? '.'), { dry: flags.has('--dry'), update, beside: start || update })
  if (!start && !project.has('package.json')) { print(`no package.json in ${project.root}: run this in the project's folder, or node copy.mjs start <look> for a new one`); return 1 }

  const copies = start ? [] : project.copies()
  const older = copies.filter(({ recorded }) => !recorded)
  // Also without --update for the files that every copy adds to: afterwards they no longer say what their commit said.
  const unread = update ? await recognise(source, project, older) : await recognise(source, project, older.filter(({ path }) => itemOf(path) === 'foundation')).catch(() => [])
  const all = update && words.length === 0
  const there = all ? await Promise.all([...new Set(copies.map(({ path }) => itemOf(path)))].map(async name => ({ name, item: await source.item(name) }))) : []
  const wanted = start ? [`look-${look}`, `project-${shape}`] : command === 'look' ? [`look-${look}`] : all ? there.filter(({ item }) => item).map(({ name }) => name) : words
  if (wanted.length === 0) { print(`no copy in ${project.root}/src/ui names its piece and commit in its first line: say which piece, node copy.mjs Button --update`); return 1 }

  const inside = start || all ? [] : wanted.filter(name => partOfStart.test(name))
  if (inside.length > 0) { print(`${inside.join(', ')}: part of a new project, node copy.mjs start <look> writes it`); return 1 }
  const asked = await Promise.all(wanted.map(name => source.item(name)))
  const wrong = wanted.filter((_, index) => asked[index] === undefined)
  if (wrong.length > 0) { print((await Promise.all(wrong.map(name => meant(source, name)))).join('\n')); return 1 }
  const order = [...new Set(asked.flatMap(item => item!.meta.order))]
  const items = (await Promise.all(order.map(async name => asked.find(item => item!.name === name) ?? source.item(name)))) as Item[]
  const fill = filling(items, look, flags.get('--name') ?? '')

  const [one, many] = (flags.get('--as') ?? '').split(',')
  if (many) {
    const other = asked.filter(item => !ofRecords(item!) && (item!.meta.tier === 'page' || !asked.some(each => ofRecords(each!)))).map(item => item!.name)
    if (other.length > 0) { print(`--as is for ListPage, DetailPage and Directory. ${other.join(', ')} ${other.length > 1 ? 'are' : 'is'} not over one kind of record: copy without --as. Nothing is written`); return 1 }
    const clash = items.filter(item => wanted.includes(item.name) && ofRecords(item)).flatMap(item => clashes(item, one!, many))
    if (clash.length > 0) { print(`${clash.join('\n')}\nNothing is written. Take a longer word, --as salesOrder,salesOrders for orders, and shorten by hand what people read`); return 1 }
  }
  for (const item of items) {
    const recipe = many && wanted.includes(item.name) && ofRecords(item)
    const beside = recipe ? taken(project, `src/pages/${capital(many)}`, item) : []
    for (const { target, content } of item.files) {
      let path = target.replace(/^~\//, '')
      const own = fill(content, path)
      if (path === '.gitignore') ignore(project, own)
      else if (item.meta.append?.includes(path)) append(project, path, own)
      else if (path === 'package.json') manifest(project, own)
      else if (recipe) {
        const text = beside.reduce((all, name) => all.replaceAll(`'./${name}'`, `'./${item.name}.${name}'`), own)
        const [, file = ''] = /^src\/pages\/[^/]+\/(.+)$/.exec(path) ?? []
        path = `src/pages/${capital(many)}/${beside.includes(file.replace(/\.ts$/, '')) ? `${item.name}.` : ''}${renamed(file, one!, many)}`
        project.copy(path, renamed(text, one!, many))
      }
      else project.copy(path, own)
      from.set(path, item)
    }
    for (const asset of item.meta.assets ?? []) {
      const path = asset.target.replace(/^~\//, '')
      project.copy(path, await source.bytes(asset.address))
      from.set(path, item)
    }
  }
  const as = (text: string): string => (many ? renamed(text, one!, many) : text)
  const added = complete(project, items, from, as)
  project.close()
  // What a piece no longer has, or stands elsewhere now.
  const left = update ? copies.filter(copy => !from.has(copy.path) && (all || order.includes(itemOf(copy.path)))).map(({ path }) => path) : []
  report({ source, project, from, items, wanted, start, all, look, named: Boolean(flags.get('--name')), added, as, area: many && capital(many), older, unread, left }, print)
  return 0
}

/** The item a file in src/ui belongs to: its folder, or the file itself for what pieces share. By its place, for a first line written by hand may say anything. */
export function itemOf(path: string): string {
  const [first = '', second] = path.replace(/^src\/ui\/(blocks\/)?/, '').split('/')
  const file = (second ?? first).replace(/\.\w+$/, '')
  if (first === 'presets' || first === 'fonts') return `look-${file}`
  if (second !== undefined) return first
  return /^(tokens|base|motion|messages)$/.test(file) ? 'foundation' : file
}

/** Compares copies without a record with what their commit said. The answer: those whose commit cannot be read. */
async function recognise(source: Source, project: Project, copies: readonly Copy[]): Promise<string[]> {
  const originals = await Promise.all(copies.map(async ({ path, commit }) => ({ path, original: await source.was(commit, path.replace(/^src\//, '')) })))
  for (const { path, original } of originals) if (original !== undefined) project.recognise(path, original)
  return originals.filter(({ original }) => original === undefined).map(({ path }) => path)
}

/** What only makes sense together, as `start` writes it; a look has a command of its own. */
const partOfStart = /^project(-|$)/

/** What the product is called until somebody says it. */
const nameless = 'New product'

/** The placeholders of the templates: the look and what goes with it, the product, the day. */
function filling(items: readonly Item[], look: string, name: string): (text: string, path: string) => string {
  const values: Record<string, string> = { ...items.find(item => item.meta.fill)?.meta.fill, LOOK: look, NAME: name || nameless, SLUG: slug(name), DATE: new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }), COMMIT: items[0]!.meta.commit }
  return (text, path) => text.replace(/%([A-Z]+)%/g, (whole, key: string) => values[key] === undefined ? whole : written(values[key], path))
}

/** A name as the file takes it: "O'Brien" ends a string in a script, a quote an attribute in a page. */
function written(value: string, path: string): string {
  if (path.endsWith('.json')) return JSON.stringify(value).slice(1, -1)
  // Quoted once, once in a template literal.
  if (path.endsWith('.ts')) return value.replace(/[\\'`$]/g, '\\$&')
  if (/\.(vue|html)$/.test(path)) return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
  return value
}

/** The product's name as npm takes it: "Kontor & Buch" becomes kontor-buch. */
const slug = (name: string): string => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app'
const capital = (word: string): string => word[0]!.toUpperCase() + word.slice(1)
/** The recipes over one kind of record are written for customers; "a customer" becomes "an invoice". */
function renamed(text: string, one: string, many: string): string {
  const article = /^[aeiou]/i.test(one) ? text.replace(/\b([Aa]) (?=customer\b)/g, '$1n ') : text
  const words: Record<string, string> = { customers: many, Customers: capital(many), customer: one, Customer: capital(one) }
  return article.replace(/[Cc]ustomers?/g, word => words[word]!)
}

/** A list, a record, a directory: their page is one of the customers. A home page or the settings are not. */
const ofRecords = ({ meta, files }: Item): boolean => meta.tier === 'page' && files.some(({ content }) => /data-page="customers\.|\bpage: 'customers\./.test(content))

/** The names an arrow function takes: `event => ...`, `(row, { id }) => ...`. */
const parameters = (code: string): RegExpExecArray[] => [...code.matchAll(/(\w+) =>/g), ...[...code.matchAll(/\(([^()]*)\)(?::[^=()]+)? =>/g)].flatMap(([, list]) => [...list!.matchAll(/(?:^|[,{])\s*(\w+)/g)])]

/** Two names of a file that would become one: a list of customers has `users` of its own, who own them. */
function clashes(item: Item, one: string, many: string): string[] {
  return item.files.flatMap(({ content, target }) => {
    const code = content.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    const declared = new Set([...code.matchAll(/\b(?:const|let|function|class|type|interface)\s+(\w+)/g), ...[...code.matchAll(/\b(?:import(?: type)?|const|let)\s*[{[]([^}\]]*)[}\]]/g)].flatMap(([, list]) => [...list!.matchAll(/(\w+)\s*(?:=[^,]*)?(?:,|$)/g)]), ...parameters(code)].map(([, name]) => name!))
    return [...declared].filter(name => renamed(name, one, many) !== name && declared.has(renamed(name, one, many)))
      .map(name => `${item.name} has a name ${renamed(name, one, many)} of its own in ${target.slice(target.lastIndexOf('/') + 1)}, beside ${name}`)
  })
}

/** The names another recipe has taken in the folder of the records: a list and a detail page each have texts and actions. */
const taken = (project: Project, area: string, { name }: Item): string[] =>
  ['messages', 'actions'].filter(file => project.has(`${area}/${file}.ts`) && !project.read(`${area}/${file}.ts`)!.startsWith(`// govengers/ui ${name} @`))

/** A section for a file that every project has: at its end, once. */
function append(project: Project, path: string, section: string): void {
  const there = project.read(path)
  if (there === undefined) project.copy(path, section.trimStart())
  else if (!there.includes(section.trim().split('\n')[0]!)) { project.save(path, `${there.trimEnd()}\n\n${section.trim()}\n`); project.updated.push(path) }
}

/** .gitignore: the lines it lacks. */
function ignore(project: Project, content: string): void {
  const there = project.read('.gitignore')
  if (there === undefined) return project.copy('.gitignore', content)
  const bare = (line: string): string => line.trim().replace(/^\/|\/$/g, '')
  const has = new Set(there.split('\n').map(bare))
  const lacks = content.split('\n').filter(line => !has.has(bare(line)))
  if (lacks.length > 0) { project.save('.gitignore', `${there.trimEnd()}\n${lacks.join('\n')}\n`); project.updated.push('.gitignore') }
}

/** package.json: what is missing in it; what is there stays. */
function manifest(project: Project, content: string): void {
  const ours = JSON.parse(content) as Record<string, unknown>
  const there = JSON.parse(project.read('package.json') ?? '{}') as Record<string, unknown>
  const merged = { ...ours, ...there }
  for (const key of ['scripts', 'dependencies', 'devDependencies']) merged[key] = { ...(ours[key] as object), ...(there[key] as object | undefined) }
  const text = `${JSON.stringify(merged, null, 2)}\n`
  if (text !== project.read('package.json')) { project.save('package.json', text); project.written.push('package.json') }
}

interface Added { tokens: string[]; texts: string[]; packages: string[]; unplaced: Texts }

/** What the copied files read and the project's own stylesheet, messages and package.json do not have. */
function complete(project: Project, items: readonly Item[], from: ReadonlyMap<string, Item>, as: (text: string) => string): Added {
  const file = (path: string): string => items.flatMap(item => item.files).find(each => each.path === path)?.content ?? ''
  const tokens = withTokens(project.read('src/ui/tokens.css') ?? '', file('ui/tokens.css'), items.flatMap(item => item.meta.tokens))
  if (tokens.added.length > 0) project.save('src/ui/tokens.css', tokens.css)
  const wanted = Object.assign({}, ...items.map(item => item.meta.messages)) as Texts
  const texts = withTexts(project.read('src/ui/messages.ts') ?? '', wanted)
  if (texts.added.length > 0) project.save('src/ui/messages.ts', texts.ts)
  // A recipe for records of the project stands under its folder: `Invoices/ListPage` beside `Orders/ListPage`.
  const rows = [...new Map([...project.written, ...project.updated].flatMap(path => {
    const item = from.get(path)
    if (!item?.meta.tier) return []
    const [, area] = /^src\/pages\/([^/]+)\//.exec(path) ?? []
    const name = area && area !== item.name ? `${area}/${item.name}` : item.name
    const words = item.meta.intent.slice(0, 3).join(', ')
    return [[name, { name, tier: item.meta.tier, commit: item.meta.commit, words: name === item.name ? words : as(words) }] as const]
  })).values()]
  if (rows.length > 0) project.save('src/ui/INDEX.md', withIndex(project.read('src/ui/INDEX.md') ?? '', rows))
  const has = JSON.parse(project.read('package.json') ?? '{}') as Record<string, object | undefined>
  const installed = new Set([...Object.keys(has['dependencies'] ?? {}), ...Object.keys(has['devDependencies'] ?? {})])
  return { tokens: tokens.added, texts: texts.added, unplaced: texts.unplaced ? wanted : {}, packages: [...new Set(items.flatMap(item => item.dependencies))].filter(name => !installed.has(name.replace(/(.)@.*$/, '$1'))) }
}

interface Outcome { source: Source; project: Project; from: ReadonlyMap<string, Item>; items: Item[]; wanted: string[]; start: boolean; /** Every copy in src/ui. */ all: boolean; look: string; /** With `--name`. */ named: boolean; added: Added; as: (text: string) => string; area: string | undefined; /** Copies from before there was a record. */ older: Copy[]; /** Those of them whose commit cannot be read. */ unread: string[]; /** Copies of files the collection no longer has there. */ left: string[] }

const done: Readonly<Record<string, string>> = { written: 'to write', updated: 'to update' }

function report(outcome: Outcome, print: (line: string) => void): void {
  const { project, from: origin, items, start, added, unread, left } = outcome
  const { written, updated, kept } = project
  const from = (paths: readonly string[]): string => [...new Set(paths.map(path => origin.get(path)?.name ?? path))].join(', ')
  // A dry run says the same and must not claim to have done it.
  const say = (word: string, text: string): void => print(`${(project.options.dry && done[word] || word).padEnd(9)} ${text}`)
  say('from', `govengers/ui ${items[0]!.meta.commit} into ${project.root}`)
  if (written.length > 0 || updated.length === 0) say('written', written.length === 0 ? 'nothing, all of it was there' : `${written.length} files: ${start ? 'the project, its frame, the look' : from(written)}`)
  if (updated.length > 0) say('updated', from(updated))
  if (kept.length > 0) say('kept', `${kept.join(', ')}: ${start ? 'yours stay' : project.options.update ? 'changed here. The new version lies beside each as .new' : 'older or changed here. --update replaces those nobody changed'}`)
  if (project.options.update && unread.length > 0) say('unknown', `${unread.join(', ')}: the commit in the first line cannot be read, so each counts as changed`)
  if (left.length > 0) say('left over', `${left.join(', ')}: the collection has these files no more, or in another folder`)
  if (added.tokens.length > 0) say('tokens', `${added.tokens.length} added to src/ui/tokens.css: ${added.tokens.join(' ')}`)
  if (added.texts.length > 0) say('texts', `${added.texts.length} added to src/ui/messages.ts: ${added.texts.join(' ')}`)
  const steps = nextSteps(outcome)
  if (steps.length > 0) print('\nLeft to do')
  steps.forEach((step, index) => print(`${index + 1}. ${step}`))
}

function nextSteps(outcome: Outcome): string[] {
  const { source, project, items, wanted, start, look, named, added, as } = outcome
  const steps: string[] = []
  const tool = project.has('pnpm-lock.yaml') ? 'pnpm add' : project.has('yarn.lock') ? 'yarn add' : project.has('package-lock.json') ? 'npm install' : 'bun add'
  const main = project.read('src/main.ts') ?? ''
  const { all, older, left } = outcome
  if (older.length > 0) steps.push(`${older.length} copies are from before src/ui/copied.json: ${source.home}patterns/updating-older-copies.md says what has another name since then${project.options.update ? '' : '. node copy.mjs --update, without a name, brings all of them up to date'}`)
  if (project.options.beside) {
    if (project.kept.length > 0) steps.push(`Merge, then delete: ${project.kept.map(path => `${path}.new`).join(', ')}`)
    if (project.unfinished.length > 0) steps.push(`From an earlier run and left as they are: ${project.unfinished.map(path => `${path}.new`).join(', ')}. Once merged and deleted, the same command puts the newest beside yours`)
  }
  if (left.length > 0) steps.push(`Take the imports of ${left.join(', ')} to where the piece has them now, then delete the files`)
  if (start) {
    // Until its client is there, nothing of a project with a server compiles.
    if (wanted.includes('project-livewire')) steps.push(`src/api/ first: the generator of govengers/livewire writes api.ts, types.ts, filters.ts, runtime.ts and vue.ts from your server. The frame names live.notifications, live.notificationCount, calls.markNotificationRead and calls.markAllNotificationsRead: take the piece out of src/App.vue whose reads your server has not. Feedback stays: ${source.home}patterns/feedback-from-users.md has the table, the reads and the calls for your server. No server that can do this yet: node copy.mjs start <look> into another, empty folder, for here src/LoginRoute.vue and src/session.ts would stay behind`)
    if (wanted.includes('project-livewire')) steps.push('The server runs on http://localhost:8080, or say where: BACKEND_URL=http://localhost:9000 bun run dev. It answers /auth/, /api/ with the socket at /api/v1/socket, and /version for UpdateHint')
    steps.push('bun install', 'bun run dev, open it, then bun run check and bun run lint: both are clean in a fresh project')
    const called = named ? [] : project.written.filter(path => project.read(path)?.includes(nameless))
    if (called.length > 0) steps.push(`The product is called "${nameless}" until you write its name into ${called.join(', ')}`)
    steps.push('DESIGN.md is the contract of the look: fill in the lines in <angle brackets>')
    steps.push(`Pages: node copy.mjs ListPage --as invoice,invoices copies a recipe for your records${wanted.includes('project-prototype') ? `. The data stands in src/mock/data.ts, ${source.home}patterns/working-without-a-backend.md` : ''}`)
    return steps
  }
  if (added.packages.length > 0) steps.push(`${tool} ${added.packages.join(' ')}`)
  const unplaced = Object.keys(added.unplaced)
  if (unplaced.length > 0) steps.push(`src/ui/messages.ts has no \`ui: {\` block that could be read: add these texts by hand, else the pieces show their keys: ${unplaced.join(' ')}`)
  const bare = !main.includes('ui/tokens.css')
  if (bare) steps.push(`src/main.ts does not load the styles yet. An app that keeps its own styles: ${project.has('src/ui/pieces-base.css') ? '' : 'node copy.mjs pieces-base, then '}the lines of "The entry file" in ${source.home}patterns/adding-to-an-app-that-exists.md. The whole app in one look: node copy.mjs start <look>, which leaves what is there`)
  const lacks = ['ui/motion.css', ...[...main.matchAll(/ui\/presets\/([\w-]+)\.css/g)].map(([, name]) => `ui/fonts/${name}.css`)].filter(path => project.has(`src/${path}`) && !main.includes(path))
  if (!bare && lacks.length > 0) steps.push(`src/main.ts: import ${lacks.map(path => `'./${path}'`).join(' and ')} between the base styles and the preset: without them nothing moves and the letters are those of the system`)
  if (all) return steps
  if (look && wanted[0] === `look-${look}` && !bare) {
    steps.push(`src/main.ts: import './ui/fonts/${look}.css' and, after it, './ui/presets/${look}.css' in place of the look that is there; AppShell takes layout="${items.at(-1)!.meta.fill?.['LAYOUT'] ?? 'bar'}"`)
    if (project.has('DESIGN.md')) steps.push(`DESIGN.md: the look, what stands under it and the recipes that go with it, ${source.home}looks/${look}.md`)
    return steps
  }
  for (const item of items.filter(each => wanted.includes(each.name))) {
    const file = item.files.map(each => each.target.replace('~/src/', '@/')).find(path => path.endsWith(`/${item.name}.vue`))
    if (!steps.some(step => step.includes(item.meta.page))) steps.push(`Read ${source.home}${item.meta.page}${file && item.meta.tier !== 'page' ? `, then: import ${item.name} from '${file}'` : ''}`)
    if (item.meta.tier === 'page') steps.push(`${madeOurs(outcome, item)}: "When copying" on its page says what to change, which route it gets in src/router.ts and what leads to it`)
    const names = needed(item)
    if (item.meta.livewire && names.length > 0) steps.push(`${item.name} takes from @/api/api: ${names.map(as).join(', ')}. ${project.has('src/mock/data.ts') ? 'Add what is missing to src/mock/data.ts' : 'src/api/api.ts has to have them'}`)
    else if (item.meta.livewire) steps.push(`${item.name} works over livewire: its page says which reads, calls or uploads of @/api/api it takes`)
  }
  // Also what a copied piece needs only for another one, or for a type.
  const live = items.filter(({ files }) => files.some(({ content }) => content.includes("from '@/api/"))).map(({ name }) => name)
  if (live.length > 0 && !project.has('src/api/runtime.ts')) steps.splice(added.packages.length > 0 ? 1 : 0, 0, `src/api/ is missing, and ${live.join(', ')} import${live.length > 1 ? '' : 's'} from it: the generator of govengers/livewire writes it${project.has('src/session.ts') ? ' from your server. This project signs in there: without one, start another in an empty folder, node copy.mjs start <look>' : ', or node copy.mjs mock-server one that runs in the browser'}`)
  return steps
}

/** Where a recipe stands and whose records it still shows. */
function madeOurs({ from, area }: Outcome, item: Item): string {
  const files = [...from].filter(([, each]) => each === item).map(([path]) => path)
  if (area && ofRecords(item)) return `${item.name} stands in src/pages/${area}/, renamed: ${files.map(path => path.slice(path.lastIndexOf('/') + 1)).join(', ')}. Its columns, fields and texts are still those of a customer`
  return ofRecords(item)
    ? `${item.name} is written for customers (with --as invoice,invoices it comes renamed for your records)` : `${item.name} shows records of the samples`
}

/** What a recipe reads and calls: `live.customers`, `calls.createCustomer`. */
const needed = (item: Item): string[] => [...new Set(item.files.filter(({ content }) => content.includes("from '@/api/api'")).flatMap(({ content }) => content.replace(/\/\/.*$/gm, '').match(/\b(?:live|calls|uploads|downloads)(?:\.[a-zA-Z]+|\['[\w.]+'\])/g) ?? []))].sort()

/** What somebody can ask for: no parts of `start`, and a look as it is written. */
async function offered(source: Source): Promise<Known> {
  const { items, missing } = await source.known()
  return { missing, items: items.filter(({ name }) => !partOfStart.test(name)).map(item => ({ ...item, name: item.name.replace(/^look-/, 'look ') })) }
}

/** What a word fits: what to take where there is no piece, then pieces, the nearest first, and what pieces share at the end. */
async function fitting(source: Source, word: string): Promise<string[]> {
  const said = word.trim().toLowerCase()
  const close = said.replaceAll(' ', '')
  // The beginning of a word counts, not its middle: "date" is no UpdateHint.
  const begins = (text: string): boolean => text.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^\p{L}\p{N}]+/u).some((_, at, all) => all.slice(at).join(' ').startsWith(said))
  const { items, missing } = await offered(source)
  const near = ({ name, description, words }: Known['items'][number]): number => {
    const own = name.toLowerCase()
    if (own === close || words.some(each => each.toLowerCase() === said)) return 4
    if (begins(name) || own.startsWith(close) || (own.length > 4 && close.includes(own))) return 3
    return words.some(begins) ? 2 : begins(description) ? 1 : 0
  }
  const found = items.map(item => ({ item, at: near(item) - (item.group === 'modules' ? 5 : 0), fits: near(item) > 0 })).filter(({ fits }) => fits).sort((a, b) => b.at - a.at)
  return [
    ...missing.flatMap(({ words, use }) => { const asked = words.find(each => each.replaceAll(' ', '').includes(close)); return asked === undefined ? [] : [`no piece for ${asked}, take ${use.replaceAll('`', '')}`] }),
    ...found.map(({ item }) => `${item.name}: ${item.description}`),
  ]
}

async function meant(source: Source, name: string): Promise<string> {
  const near = await fitting(source, name.replace(/^(look|project)-/, ''))
  return [`there is no "${name.replace(/^look-/, 'look ')}"`, ...(near.length > 0 ? near.slice(0, 4).map(each => `  ${each}`) : [`  node copy.mjs list names all, ${source.home}llms.txt says what to take for what is not here`])].join('\n')
}

async function list(source: Source, word: string, print: (line: string) => void): Promise<void> {
  let found = word === '' ? (await offered(source)).items.map(({ name, description }) => `${name}: ${description}`) : await fitting(source, word)
  // "invoices list" is no word anybody gave a piece: then each word by itself, what fits most of them first.
  if (found.length === 0) {
    const each = (await Promise.all(word.split(/\s+/).filter(part => part.length > 2).map(part => fitting(source, part)))).flat()
    const times = (line: string): number => each.filter(other => other === line).length
    found = [...new Set(each)].sort((a, b) => times(b) - times(a))
  }
  print(found.length === 0 ? `nothing fits "${word}"` : found.join('\n'))
}
