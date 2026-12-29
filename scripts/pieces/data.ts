// What the site knows about a piece, made from its card, its code and its demo while the site is
// built: a short entry for the gallery and the search, and everything for the page of the piece.

import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'vue/compiler-sfc'
import { forProject, readCards, readContract, source, type Card, type Contract, type Example, type Group } from '../cards'
import { besides } from '../contract'
import { around, table } from '../markdown'
import { highlight } from './highlight'
import { addressOf, prose } from './prose'
import { withoutNumbers } from '../numbers'

/** One piece in a list: enough to find it and to show it. */
export interface Entry {
  name: string
  /** Its address on the site and its folder in the repository: `ui/blocks/Board`. */
  path: string
  group: Group
  tier: Card['tier']
  line: string
  /** Words people say for it, the most telling first. */
  intent: string[]
  livewire: boolean
  /** It has a demo, whose first section is the preview. */
  preview: boolean
  /** It takes the width it gets and wants much of it: a table, a chart, a page. */
  wide: boolean
  /** Its example acts on the whole document (keys, a layer over the page): a picture of it needs one of its own. */
  alone: boolean
  /** Something opens out of it and needs room under it: a menu, a list, a dialog. */
  opens: boolean
  /** What it is shows only when something opens it: a press on the button of its example, or the pointer on it. */
  behind?: 'press' | 'hover'
}

/** A part of the code: HTML with a class of one letter per token. */
export type Html = string

export interface Attribute { name: string; text: string; html: Html; value?: string }
/** The element of the first example whose props the controls change, with the code before and behind it. */
export interface Target { tag: string; before: Html; attributes: Attribute[]; empty: boolean; after: Html; indent: string; lines: boolean }

export interface PageExample {
  title: string; template: Html; script: Html; style: Html; lines: number; demoOnly: boolean
  /** It answers to keys from anywhere, or lies over the page: it gets a document of its own. */
  alone: boolean
  /** Pieces its code imports that do not come along with the piece itself. */
  also: string[]
  /** It plays the answers of a server with a timer. */
  plays: boolean
}
export interface PageProp { name: string; of?: string; type: string; kind: Contract['props'][number]['kind']; values?: string[]; required: boolean; default?: string; meaning: Html; still?: true }
export interface CopyStep { name: string; path: string; files: { path: string; bytes: number }[] }

/** The page of one piece. */
export interface Piece extends Entry {
  /** The card in the repository. */
  card: string
  about: Html
  when: Html[]
  instead: { reason: Html; pieces: string[] }[]
  props: PageProp[]
  events: { name: string; of?: string; payload: string; when: Html }[]
  /** What the card says about events where it has no table of them. */
  noEvents?: Html
  slots: { name: string; of?: string; scope: string; content: Html }[]
  keys: { keys: Html; does: Html }[]
  /** What the card says around the table of a section: the shape of a type, an example, what the component exposes. */
  notes: Record<'props' | 'events' | 'slots' | 'keys', { before: Html; after: Html } | undefined>
  gotchas: Html[]
  motion?: Html
  /** What else the card says, by its own titles. */
  more: { title: string; html: Html }[]
  examples: PageExample[]
  target?: Target
  /** What comes along, in the order to copy it, itself last. */
  copy: CopyStep[]
  packages: string[]
  tokens: number
  messages: { key: string; en: string; de: string }[]
  /** Pieces and pages that are built with it. */
  usedBy: string[]
  /** Guides that mention it. */
  guides: { name: string; path: string }[]
}

/** The name the stage gives its overrides in the code of an example. */
export const overrides = '$stage'

export interface Collection {
  entries: Entry[]
  piece: (path: string) => Piece
  /** The code of an example as a component for this site; the first one takes the overrides of the stage. */
  example: (path: string, index: number) => string
  /** How many examples each piece has. */
  counts: Map<string, number>
  /** Every file somebody may copy, from the repository root. */
  files: string[]
}

export function collect(root: string, base = '/'): Collection {
  const all = readCards(root)
  const cards = all.filter(({ tier }) => tier !== 'pattern')
  const contracts = new Map(cards.map(card => [addressOf(card.path), readContract(root, card, all)]))
  const wide = wideOnes(root, [...contracts.values()])
  const paths = new Set(all.map(({ path }) => path))
  const entry = (contract: Contract): Entry => ({
    name: contract.name, path: addressOf(contract.path), group: contract.group, tier: contract.tier, line: contract.line, intent: contract.intent, livewire: contract.livewire,
    preview: contract.examples.length > 0, wide: wide.has(contract.name), alone: alone(root, contract, contract.examples[0]), opens: opens(contract), ...behind(contract),
  })
  const of = (path: string): Contract => {
    const contract = contracts.get(path)
    if (!contract) throw new Error(`no piece at ${path}`)
    return contract
  }
  return {
    // The frame of an application comes before what stands in it; the other groups keep the order of the index.
    entries: [...contracts.values()].map(entry).sort((a, b) => Number(framing(b)) - Number(framing(a))),
    counts: new Map([...contracts].map(([path, { examples }]) => [path, examples.length])),
    files: [...new Set([...contracts.values()].flatMap(({ files, path }) => [...files, path]))],
    piece: path => ({ ...entry(of(path)), ...page(root, base, of(path), [...contracts.values()], all, paths) }),
    example: (path, index) => runnable(root, of(path), index),
  }
}

const framing = ({ group, tier }: Pick<Entry, 'group' | 'tier'>): boolean => group === 'Frame' && tier === 'layout'

/** Wide without a sign of it in their code. */
const known = ['place', 'AppShell', 'Breadcrumb', 'AgentDock', 'Page', 'PageHeader', 'Board', 'PeriodPicker', 'RangePicker', 'Panes', 'Lanes', 'LoadGrid', 'LineItems', 'PageViewer', 'ActionBar']

/**
 * Pages, and what lays itself out by a container query of its own: such an element has no width to
 * offer and needs one from outside. The same is true for a block that is built on one.
 */
function wideOnes(root: string, contracts: readonly Contract[]): Set<string> {
  // A FilterBar measures itself and shows more where it has room: in a box as wide as its content the one would drive the other.
  const contained = ({ name, files, uses }: Contract): boolean => name === 'FilterBar' || uses.includes('FilterBar') || files.some(file => /container-type:\s*inline-size/.test(readFileSync(join(root, file), 'utf8')))
  const out = new Set([...known, ...contracts.filter(contract => contract.tier === 'page' || (contract.group !== 'Overlays' && contained(contract))).map(({ name }) => name)])
  for (const { name, uses, tier, group } of contracts) if (tier === 'block' && group === 'Lists' && uses.includes('Table')) out.add(name)
  return out
}

/**
 * Whether code answers to keys pressed anywhere on the page. Two examples beside each other would both
 * hear them; with a `scope` only the one that holds the focus does.
 */
export function listens(code: string): boolean {
  return code.split('useShortcuts(').slice(1).some(rest => {
    let depth = 1
    let end = 0
    while (end < rest.length && depth > 0) { depth += '([{'.includes(rest[end]!) ? 1 : ')]}'.includes(rest[end]!) ? -1 : 0; end += 1 }
    return !/\bscope:/.test(rest.slice(0, end))
  })
}

/** What acts on the whole document as soon as it is there, whichever example shows it. */
const always = (root: string, { name, uses, files }: Contract): boolean =>
  ['Spotlight', 'AgentCursor', 'Tour', 'Lightbox', 'CommandPalette', 'WhatsNew', 'shortcuts', 'undo'].includes(name) || uses.includes('Spotlight')
  || files.some(file => /\.(vue|ts)$/.test(file) && listens(readFileSync(join(root, file), 'utf8')))
const alone = (root: string, contract: Contract, example: Example | undefined): boolean => always(root, contract) || listens(example?.script ?? '')

const opens = ({ name, uses, group }: Contract): boolean => group === 'Overlays' || ['Popover', 'Menu', 'place', 'modal', 'OptionList', 'Combobox', 'Dialog', 'Sheet'].some(each => uses.includes(each) && name !== 'Tooltip')

/**
 * Props without a control beside the stage, because the first example cannot answer them: a selection
 * of 100 where there are eight rows, a Cancel nobody listens to, a second name for a Button with words.
 * Nor what would take away what is on it: a link leaves the stage, another draft key puts another draft in
 * the field with every letter typed.
 */
const still: Readonly<Record<string, readonly string[]>> = { Button: ['label', 'type', 'ariaDescribedby', 'href'], Composer: ['draftKey', 'editing', 'hold', 'answering', 'stopAction', 'autofocus'], Table: ['matching', 'allMatching', 'capped', 'loadingRows'] }

/** Menus and dialogs are what comes out of their button; a picture of the button alone says nothing. */
function behind({ name, group, examples }: Contract): Pick<Entry, 'behind'> {
  if (['Tooltip', 'HoverCard'].includes(name)) return { behind: 'hover' }
  // Its calendars are what tells it from the other fields for a date.
  if (name === 'RangePicker') return { behind: 'press' }
  // A dialog that stands `inline` in its example is there without a press.
  const pressed = (group === 'Overlays' && !new RegExp(`<${name} inline\\b`).test(examples[0]?.template ?? '')) || ['Menu', 'CommandPalette', 'FeedbackCapture'].includes(name)
  return pressed && /<(Button|button|Menu)\b/.test(examples[0]?.template ?? '') ? { behind: 'press' } : {}
}

function page(root: string, base: string, contract: Contract, contracts: readonly Contract[], all: readonly Card[], known: ReadonlySet<string>): Omit<Piece, keyof Entry> {
  const { block, inline } = prose(contract.path, known, base)
  const shown = new Set(['Load', 'When to use it', 'Use something else when', 'Props', 'Events', 'Slots', 'Gotchas', 'Motion'])
  const path = (name: string): string => addressOf(all.find(card => card.name === name)!.path)
  const byName = new Map(contracts.map(each => [each.name, each]))
  const target = contract.examples[0] && targetOf(contract.name, contract.examples[0])
  /** What the example keeps itself: a control beside it would say something else than the stage, and hold it there. */
  const kept = target?.attributes.filter(({ text }) => text.startsWith('v-model')).map(({ name }) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())) ?? []
  const { motion, keys } = { motion: contract.sections['Motion'], keys: contract.keys }
  const titles = Object.keys(contract.sections)
  /** The words around a table that became rows; a section of words alone stands under its own title. */
  const notes = (title: string | undefined, rows: readonly unknown[]): { before: Html; after: Html } | undefined => {
    const { before, after } = around(rows.length > 0 && title ? contract.sections[title] : '')
    return before || after ? { before: block(before), after: block(after) } : undefined
  }
  return {
    card: contract.path,
    about: block(contract.about),
    when: contract.when.map(inline),
    instead: contract.instead.map(({ text, pieces }) => ({ reason: inline(reasonOf(text)), pieces: pieces.map(path) })),
    props: contract.props.map(prop => ({ ...prop, type: prop.type.replace(/\s*\|\s*undefined$/, ''), meaning: inline(prop.meaning), ...(kept.includes(prop.name) || still[contract.name]?.includes(prop.name) ? { still: true as const } : {}) })),
    events: contract.events.map(event => ({ ...event, when: inline(event.when) })),
    slots: contract.slots.map(slot => ({ ...slot, content: inline(slot.content) })),
    keys: keys.map(({ keys, does }) => ({ keys: inline(keys), does: inline(does) })),
    notes: { props: notes('Props', contract.props), events: notes('Events', contract.sections['Events']?.includes('\n|') || contract.sections['Events']?.startsWith('|') ? contract.events : []), slots: notes('Slots', contract.slots), keys: notes(titles.find(title => /^Keys\b/.test(title)), keys) },
    gotchas: contract.gotchas.map(text => inline(leading(text))),
    ...(motion ? { motion: block(motion) } : {}),
    more: Object.entries({ [contract.usual.includes('```') ? 'The usual call' : 'Copied with it']: contract.usual, ...contract.sections })
      .filter(([title, text]) => !shown.has(title) && text !== '' && !(keys.length > 0 && /^Keys\b/.test(title)) && !(title === 'Texts' && onlyNames(text)))
      // Its props stand among the props.
      .map(([title, text]) => [title, Object.keys(table(text)[0] ?? {})[0] === 'Prop' ? Object.values(around(text)).filter(Boolean).join('\n\n') : text] as const)
      .filter(([, text]) => text !== '')
      .map(([title, text]) => ({ title: withoutNumbers(title), html: block(text) })),
    ...(contract.events.length === 0 && says(contract.sections['Events']) ? { noEvents: block(contract.sections['Events']!) } : {}),
    examples: contract.examples.map(example => ({ ...shownExample(example), alone: alone(root, contract, example), also: besides(contract, example.script, contracts) })),
    ...(target ? { target } : {}),
    copy: contract.order.map(name => byName.get(name)!).map(({ name, path, files }) => ({ name, path: addressOf(path), files: files.map(file => ({ path: file, bytes: statSync(join(root, file)).size })) })),
    packages: [...new Set(contract.order.flatMap(name => byName.get(name)!.packages))].sort(),
    tokens: contract.tokens.length,
    messages: contract.messages,
    usedBy: contracts.filter(({ uses }) => uses.includes(contract.name)).map(({ path }) => addressOf(path)),
    guides: all.filter(({ tier, uses }) => tier === 'pattern' && uses.includes(contract.name)).map(({ name, path }) => ({ name, path: addressOf(path) })),
  }
}

/**
 * A list of fourteen warnings is read by its beginnings: the first statement of each stands out, up to
 * the first full stop, colon or semicolon that is not inside code or brackets.
 */
export function leading(text: string): string {
  let depth = 0
  for (let at = 0; at < Math.min(text.length - 1, 130); at += 1) {
    const sign = text[at]!
    if (sign === '`') { at = text.indexOf('`', at + 1); if (at < 0) return text; continue }
    if ('([{'.includes(sign)) depth += 1
    else if (')]}'.includes(sign)) depth -= 1
    else if (depth === 0 && at > 11 && '.:;'.includes(sign) && text[at + 1] === ' ') return `**${text.slice(0, at)}**${text.slice(at)}`
  }
  return text
}

/** A list of keys and nothing else: their words stand under "Copy it". */
const onlyNames = (text: string): boolean => text.replace(/`[^`]*`/g, '').replace(/\b(and|or)\b/g, '').replace(/[\s,.;]/g, '') === ''

/** A sentence where a table was looked for ("None: each item runs its own `run`"), unless it is only that. */
const says = (text: string | undefined): boolean => Boolean(text) && !/^None\.?$/.test(text!)

/** "Choosing a value: [Select](...)." without the pieces, which stand apart: "Choosing a value". */
function reasonOf(text: string): string {
  const cut = /^([^[]*?):\s*(?:the\s+)?\[/.exec(text)
  return cut ? cut[1]! : text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\.$/, '')
}

function shownExample(example: Example): Omit<PageExample, 'alone' | 'also'> {
  const whole = source(forProject(example))
  const start = whole.indexOf('<template>\n') + '<template>\n'.length
  const end = whole.indexOf('\n</template>', start)
  const style = whole.indexOf('<style', end)
  return {
    title: example.title,
    template: dedented(highlight(whole, 'vue', start, end)),
    script: example.script ? highlight(whole, 'vue', 0, start - '<template>\n'.length).trimEnd() : '',
    style: style > 0 ? highlight(whole, 'vue', style).trimEnd() : '',
    lines: example.template.split('\n').length,
    demoOnly: example.demoOnly,
    plays: /new Promise[^\n]{0,80}setTimeout|new Promise[^\n]{0,80}later\(/.test(example.script),
  }
}

/** The template stands two spaces in; the page shows it at the edge. */
const dedented = (html: Html): Html => html.replace(/^ {2}/gm, '')

interface Node { type: number; tag?: string; props?: { name: string; arg?: { content?: string }; value?: { content: string }; loc: Span }[]; children?: Node[]; isSelfClosing?: boolean; loc: Span }
interface Span { source: string; start: { offset: number }; end: { offset: number } }

/** Where the piece stands in its own example: the one with the most props, as it says the most. */
function find(name: string, text: string): Node | undefined {
  const { descriptor } = parse(text)
  const found: Node[] = []
  const visit = (node: Node): void => {
    if (node.tag === name) found.push(node)
    node.children?.forEach(visit)
  }
  if (descriptor.template?.ast) (descriptor.template.ast.children as unknown as Node[]).forEach(visit)
  return found.sort((a, b) => b.props!.length - a.props!.length)[0]
}

function targetOf(name: string, example: Example): Target | undefined {
  const text = `<template>\n${example.template}\n</template>\n`
  const node = find(name, text)
  if (!node) return undefined
  const first = '<template>\n'.length
  const attributes = node.props!.map(({ name, arg, value, loc }) => ({
    name: name === 'bind' || name === 'model' ? arg?.content ?? (name === 'model' ? 'model-value' : 'v-bind') : name === 'on' ? `@${arg?.content ?? ''}` : name,
    text: loc.source,
    html: highlight(text, 'vue', loc.start.offset, loc.end.offset),
    ...(value && !['bind', 'model', 'on', 'if', 'for', 'slot'].includes(name) ? { value: value.content } : {}),
  }))
  const open = node.props!.at(-1)?.loc.end.offset ?? node.loc.start.offset + 1 + name.length
  const close = text.indexOf('>', open) + 1
  const lead = text.slice(text.lastIndexOf('\n', node.loc.start.offset) + 1, node.loc.start.offset)
  return {
    tag: name,
    before: highlight(text, 'vue', first, node.loc.start.offset),
    attributes,
    empty: node.isSelfClosing ?? false,
    after: highlight(text, 'vue', close, text.length - '\n</template>\n'.length),
    indent: /^\s*/.exec(lead)![0],
    lines: new Set(node.props!.map(({ loc }) => text.slice(0, loc.start.offset).split('\n').length)).size > 1,
  }
}

/** The example as a component of this site: imports from the repository, the fake client, and the overrides of the stage on the first. */
function runnable(root: string, contract: Contract, index: number): string {
  const example = contract.examples[index]
  if (!example) throw new Error(`${contract.name} has no example ${index}`)
  let text = source(example)
  if (index === 0) {
    const node = find(contract.name, text)
    if (node) {
      const at = node.props!.at(-1)?.loc.end.offset ?? node.loc.start.offset + 1 + contract.name.length
      // A tag takes one v-bind without a name: what the example binds itself goes into that of the stage.
      const own = node.props!.find(({ name, arg }) => name === 'bind' && !arg)?.loc
      const bound = own ? `{ ...${own.source.slice('v-bind="'.length, -1)}, ...${overrides} }` : overrides
      const until = own?.start.offset ?? at
      text = `${text.slice(0, until).trimEnd()}${own ? text.slice(own.end.offset, at) : ''} v-bind="${bound}"${text.slice(at)}`
      const line = `import { overrides as ${overrides} } from '@/site/pieces/overrides'\n`
      text = example.script ? text.replace(/^<script[^>]*>\n/, open => open + line) : `<script setup lang="ts">\n${line}</script>\n\n${text}`
    }
  }
  return text.replace(/(from\s+['"])@\/(ui|pages)\//g, `$1${root}/$2/`).replace(/(from\s+['"])@\/api\/(?:api|filters|types)(['"])/g, '$1@/fake/api$2')
}
