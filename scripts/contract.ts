// One card read to the end (D10): what the site shows for a piece and what the published files
// carry. The card gives the words, the code gives the files, tokens, messages and packages, the
// demo gives the examples. `contract.test.ts` holds card and code against each other.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, posix, relative } from 'node:path'
import { messages } from '../ui/messages'
import type { Card } from './cards'
import { picture, readExamples, type Example } from './examples'
import { bullets, links, plain, sections, table, tables } from './markdown'

export interface Prop {
  name: string
  /** The component of the folder it belongs to, when the piece has more than one (`MarkdownEditor`). */
  of?: string
  /** As the card writes it: `sm | md | lg`. */
  type: string
  /** What a control for it would be. */
  kind: 'boolean' | 'string' | 'number' | 'icon' | 'enum' | 'other'
  /** The values of an `enum`. */
  values?: string[]
  required: boolean
  /** Absent when the card says none. */
  default?: string
  meaning: string
}
/** `of`: as with a prop. */
export interface Event { name: string; of?: string; payload: string; when: string }
export interface Slot { name: string; of?: string; scope: string; content: string }
export interface Key { keys: string; does: string }
/** One line of "Use something else when", with the pieces it links. */
export interface Alternative { text: string; pieces: string[] }
export interface Message { key: string; en: string; de: string }

export interface Contract extends Card {
  /** Everything before the first section, without the heading. */
  about: string
  when: string[]
  instead: Alternative[]
  props: Prop[]
  events: Event[]
  slots: Slot[]
  keys: Key[]
  gotchas: string[]
  /** The usual call, as the card writes it behind the tables of `## Load`, with what has to be known for it; empty without one. */
  usual: string
  /** Every section of the card by its title, as Markdown, for what has no field of its own. */
  sections: Record<string, string>
  /** What is copied, from the repository root: no card, demo or test. */
  files: string[]
  /** The names of the pieces to copy, dependencies first, itself last. */
  order: string[]
  /** npm packages its own files import. */
  packages: string[]
  /** `--ui-*` tokens its own files read. */
  tokens: string[]
  /** `ui.*` texts it says itself. */
  messages: Message[]
  /** The demo's sections, the first is the preview; empty without a demo. */
  examples: Example[]
}

/** What every project has before the first piece: copied by `start-project`, never listed as a dependency. */
export const foundation = ['ui/tokens.css', 'ui/base.css', 'ui/motion.css', 'ui/messages.ts'] as const

export function readContract(root: string, card: Card, cards: readonly Card[]): Contract {
  const text = readFileSync(join(root, card.path), 'utf8')
  const parts = sections(text.replace(/^---\n[\s\S]*?\n---\n/, ''))
  const files = filesOf(root, card)
  const code = files.map(file => readFileSync(join(root, file), 'utf8'))
  const demo = join(root, card.path.replace(/\.md$/, '.demo.vue'))
  const declared = new Set([...readFileSync(join(root, 'ui/tokens.css'), 'utf8').matchAll(/^\s*(--ui-[\w-]+)\s*:/gm)].map(([, name]) => name!))
  const names = new Map(cards.map(each => [each.path, each.name]))
  return {
    ...card,
    about: parts.get('')!.replace(/^# .*\n+/, ''),
    when: bullets(parts.get('When to use it')),
    instead: bullets(parts.get('Use something else when')).map(line => ({ text: line, pieces: links(line).flatMap(({ to }) => names.get(posix.join(posix.dirname(card.path), to)) ?? []) })),
    props: propsOf(parts),
    events: eventsOf(parts, files),
    slots: slotsOf(parts, files),
    keys: keysOf(parts),
    gotchas: bullets(parts.get('Gotchas')),
    usual: (parts.get('Load') ?? '').replace(/^[\s\S]*\n\|[^\n]*(?:\n|$)/, '').trim(),
    sections: Object.fromEntries([...parts].filter(([title]) => title !== '')),
    files,
    order: orderOf(card, cards),
    packages: unique(code.flatMap(importsOf).flatMap(from => (/^[.@]\//.test(from) || from.startsWith('..') || from.startsWith('node:') ? [] : from.split('/').slice(0, from.startsWith('@') ? 2 : 1).join('/')))),
    tokens: unique(code.flatMap(each => each.match(/--ui-[a-z0-9-]*[a-z0-9]/g) ?? [])).filter(name => declared.has(name)),
    messages: messagesOf([...code, parts.get('Messages') ?? '', parts.get('Texts') ?? '']),
    examples: existsSync(demo) ? readExamples(readFileSync(demo, 'utf8'), relative(root, demo)).map(example => ({ ...example, demoOnly: example.demoOnly || !copied(example, cards, root) })) : [],
  }
}

/** A project has all an example imports: files that are copied, and the client. A picture is one of its own (`forProject`). */
function copied({ script }: Example, cards: readonly Card[], root: string): boolean {
  return importsOf(script).filter(from => from.startsWith('@/') && !from.startsWith('@/api/') && !picture.test(from)).every(from => {
    const path = from.slice(2)
    if ((foundation as readonly string[]).includes(`${path}.ts`)) return true
    const card = cards.find(each => posix.dirname(each.path) === posix.dirname(path) && basename(posix.dirname(path)) === each.name) ?? cards.find(each => each.path === `${path}.md`)
    return card !== undefined && filesOf(root, card).some(file => file === path || file === `${path}.ts`)
  })
}

/** The files of a piece: its folder without what the card's "Do not load" names (a demo's helper), or the one module beside a card like ui/format.md. What runs outside the browser comes from `scripts/`. */
export function filesOf(root: string, card: Card): string[] {
  const folder = dirname(card.path)
  if (basename(folder) !== card.name) return [card.path.replace(/\.md$/, '.ts')].filter(file => existsSync(join(root, file)))
  const walk = (dir: string): string[] => readdirSync(join(root, dir)).flatMap(entry => (statSync(join(root, dir, entry)).isDirectory() ? walk(posix.join(dir, entry)) : [posix.join(dir, entry)]))
  const skipped = /\| Skip \|[\s\S]*/.exec(sections(readFileSync(join(root, card.path), 'utf8')).get('Load') ?? '')?.[0] ?? ''
  const left = table(skipped).flatMap(row => namesIn(row['Skip']!))
  return [...walk(folder), ...(card.scripts ? walk(card.scripts) : [])].filter(file => !/(\.md|\.demo\.vue|\.test\.ts)$/.test(file) && !left.includes(basename(file))).sort((a, b) => Number(b === card.component) - Number(a === card.component) || a.localeCompare(b))
}

/** Itself and all it uses, each behind what it needs, so files can be copied one after the other. */
export function orderOf(card: Card, cards: readonly Card[], seen: string[] = []): string[] {
  const open = [...seen]
  const visit = (name: string, path: readonly string[]): void => {
    if (open.includes(name) || path.includes(name)) return
    for (const used of cards.find(each => each.name === name)?.uses ?? []) visit(used, [...path, name])
    open.push(name)
  }
  visit(card.name, [])
  return open
}

/** The pieces that code beside a piece imports, an example for one, and that a copy of the piece does not bring. */
export function besides({ order }: Contract, code: string, contracts: readonly Contract[]): string[] {
  const paths = new Set(importsOf(code).filter(from => /^@\/(ui|pages)\//.test(from)).map(from => (/\.\w+$/.test(from) ? from.slice(2) : `${from.slice(2)}.ts`)))
  // An excerpt imports nothing: its tags say what it takes.
  const tags = new Set([...code.matchAll(/<([A-Z]\w+)[\s/>]/g)].map(([, tag]) => tag!))
  return contracts.filter(({ name, component, files }) => !order.includes(name) && (files.some(file => paths.has(file)) || (component !== undefined && tags.has(name)))).map(({ name }) => name).sort()
}

/** What a file imports, statically or on demand, styles included. A field called "from" in a template is no import. */
export function importsOf(code: string): string[] {
  // A space or a bracket stands before the name: `['import', 'report']` and `v-if="from" class="..."` import nothing.
  const scripts = /(?:(?<=[\s}])from\s+|\bimport\s+)['"]([^'"\n]+)['"]|\bimport\s*\(\s*(?:\/\*[^*]*\*\/\s*)?(['"`])([^'"`$\n]+)\2/
  const styles = /<(?:style|script)[^>]*\bsrc=["']([^"']+)["']|@import\s+(?:url\()?['"]([^'"]+)['"]/
  return [...code.matchAll(new RegExp(`${scripts.source}|${styles.source}`, 'g'))].map(([, script, , called, block, style]) => (script ?? called ?? block ?? style)!)
}

function propsOf(parts: ReadonlyMap<string, string>): Prop[] {
  return [...parts].flatMap(([title, text]) => {
    const rows = table(text)
    const head = Object.keys(rows[0] ?? {})[0]
    if (title !== 'Props' && head !== 'Prop') return []
    return rows.flatMap(row => namesIn(row[head!]!).map(written => {
      const type = plain(row['Type'])
      const said = plain(row['Default'])
      return {
        name: written.startsWith('v-model') ? written.slice(8) || 'modelValue' : written,
        ...(title === 'Props' ? {} : { of: title }),
        type,
        ...kindOf(type),
        required: said === 'required',
        ...(['', 'required', 'none'].includes(said) ? {} : { default: said }),
        meaning: row['Notes'] ?? '',
      }
    }))
  })
}

function kindOf(type: string): Pick<Prop, 'kind' | 'values'> {
  if (type === 'boolean' || type === 'string' || type === 'number') return { kind: type }
  if (type === 'IconName') return { kind: 'icon' }
  const values = type.split('|').map(part => part.trim().replace(/^['"]|['"]$/g, '')).filter(part => part !== 'undefined')
    .flatMap(part => { const range = /^(\d+)\.\.(\d+)$/.exec(part); return range ? Array.from({ length: Number(range[2]) - Number(range[1]) + 1 }, (_, index) => String(Number(range[1]) + index)) : [part] })
  const plainTypes = ['string', 'number', 'boolean', 'null', 'unknown']
  if (values.length === 1 && ['string', 'number', 'boolean'].includes(values[0]!)) return { kind: values[0] as Prop['kind'] }
  return values.length > 1 && values.every(value => /^[\w-]+$/.test(value) && !plainTypes.includes(value)) ? { kind: 'enum', values } : { kind: 'other' }
}

/** `` `title`, `subtitle` `` or `default` or `` `cell-<key>` ``. */
function namesIn(cell: string): string[] {
  const quoted = [...cell.matchAll(/`([^`]+)`/g)].map(([, name]) => name!)
  return quoted.length > 0 ? quoted : [cell]
}

/** The rows of the tables headed `head`: of the section named after them, and of the sections named after another component of the folder. */
function rowsOf(parts: ReadonlyMap<string, string>, files: readonly string[], head: 'Event' | 'Slot'): { row: Record<string, string>; name: string; of?: string }[] {
  return [...parts].filter(([title]) => title === `${head}s` || files.some(file => file.endsWith(`/${title}.vue`)))
    .flatMap(([title, text]) => tables(text).filter(rows => rows[0] && head in rows[0]).flat().flatMap(row => namesIn(row[head]!).map(name => ({ row, name, ...(title === `${head}s` ? {} : { of: title }) }))))
}

function eventsOf(parts: ReadonlyMap<string, string>, files: readonly string[]): Event[] {
  const rows = rowsOf(parts, files, 'Event')
  if (rows.length > 0) return rows.map(({ row, ...event }) => ({ ...event, payload: plain(row['Payload']), when: row['When'] ?? '' }))
  const text = parts.get('Events') ?? ''
  // A short card says it in a sentence: `update:modelValue` with a `string`.
  if (text === '' || /^None\b/.test(text)) return []
  const name = /^`([\w:-]+)`\s*(?:with (?:an? )?)?([\s\S]*)$/.exec(text)
  return name ? [{ name: name[1]!, payload: '', when: name[2]!.replace(/\s+/g, ' ').replace(/^\.$/, '') }] : []
}

function slotsOf(parts: ReadonlyMap<string, string>, files: readonly string[]): Slot[] {
  return rowsOf(parts, files, 'Slot').map(({ row, ...slot }) => ({ ...slot, scope: plain(row['Props'] ?? row['Scope']), content: row['Content'] ?? '' }))
}

/** The table of `## Keys`; a second column of its own (list open, list closed) goes into the sentence, unless the key does nothing there. */
function keysOf(parts: ReadonlyMap<string, string>): Key[] {
  const text = [...parts].find(([title]) => /^Keys\b/.test(title))?.[1]
  return table(text).map(row => {
    const [first, ...rest] = Object.entries(row)
    return { keys: first![1], does: rest.length === 1 ? rest[0]![1] : rest.filter(([, cell]) => cell !== '').map(([head, cell]) => `${head}: ${cell}`).join('. ') }
  })
}

/** The keys that stand in the code, and those it puts together: `ui.severity${level}` says every one that begins so, `ui.${range}` every one whose name stands in quotes in the same file. */
export function messagesOf(texts: readonly string[]): Message[] {
  const { en, de } = { en: messages.en.ui as Record<string, unknown>, de: messages.de.ui as Record<string, unknown> }
  const written = texts.flatMap(text => [...text.matchAll(/['"`]ui\.(\w+)['"`]/g)].map(([, key]) => key!))
  const made = texts.flatMap(text => [...text.matchAll(/\bt\(`ui\.(\w*)\$\{/g)].flatMap(([, start]) =>
    Object.keys(en).filter(key => (start === '' ? text.includes(`'${key}'`) : new RegExp(`^${start}[A-Z]`).test(key)))))
  const keys = unique([...written, ...made])
  return keys.filter(key => key in en).map(key => ({ key: `ui.${key}`, en: String(en[key]), de: String(de[key]) }))
}

function unique(items: readonly string[]): string[] {
  return [...new Set(items)].sort()
}
