// Cuts a demo into its examples: every `<section>` with its `<h2>` as the title, its template, and
// the part of the demo's script that this section uses, so an example is complete on its own. The
// site shows them, the published files carry them. Compiler parts come with Vue.

import { posix } from 'node:path'
import { babelParse, parse } from 'vue/compiler-sfc'
import { clientImports } from './client'
import { declared, taken, written } from './names'

export interface Example {
  /** The heading of the section, "Sending an invoice". */
  title: string
  /** The markup below the heading. */
  template: string
  /** The imports and statements the markup needs, with import paths as a project has them; empty when it needs none. */
  script: string
  /** The rules of the demo's own style that the markup's classes need. */
  style: string
  /** It uses what only this site has (its server in `@/fake/`, its papers, a helper of the demo): to look at, not to paste. */
  demoOnly: boolean
}

/** An expression of a template; its tree is `null` for a mere name, and missing where Vue made none. */
interface Expression { content: string; ast?: object | null | false; loc: { source: string } }
/** The nodes of a template that matter here: elements, interpolations, and the expressions of directives. */
interface Node { type: number; tag?: string; props?: Attribute[]; children?: Node[]; content?: Expression | string; loc: { source: string; start: { offset: number }; end: { offset: number } } }
interface Attribute { type: number; name: string; value?: { content: string }; exp?: Expression; arg?: Expression & { isStatic: boolean }; forParseResult?: { source: Expression; value?: Expression; key?: Expression; index?: Expression } }
const element = 1
const interpolation = 5
const attribute = 6
const directive = 7

export const picture = /\.(webp|png|jpe?g|svg)$/

/** The example as somebody pastes it: a picture of this site becomes the address of one of their own. */
export function forProject(example: Example): Example {
  return { ...example, script: example.script.replace(/^import (\w+) from '@\/[^']*?([\w-]+\.(?:webp|png|jpe?g|svg))'$/gm, "const $1 = '/$2' // a picture of your own, in public/") }
}

/** A whole component from an example, ready to paste. */
export function source({ script, template, style }: Example): string {
  return [
    ...(script ? [`<script setup lang="ts">\n${script}\n</script>\n`] : []),
    `<template>\n${indent(template, '  ')}\n</template>\n`,
    ...(style ? [`<style scoped>\n${style}\n</style>\n`] : []),
  ].join('\n')
}

/** The examples of a demo; `file` is its path from the repository root. A demo with one wrapper around its sections works too. */
export function readExamples(text: string, file: string): Example[] {
  const { descriptor } = parse(text, { filename: file })
  if (!descriptor.template?.ast) return []
  let roots = (descriptor.template.ast.children as unknown as Node[]).filter(node => node.type === element)
  if (roots.length === 1 && roots[0]!.tag !== 'section') roots = roots[0]!.children!.filter(node => node.type === element)
  const rules = readRules(descriptor.styles.map(({ content }) => content).join('\n'))
  const statements = readStatements(descriptor.scriptSetup?.content ?? '', file)
  const sections = roots.filter(node => node.tag === 'section').map(section => {
    const heading = section.children!.find(node => node.tag === 'h2')
    const inner = section.children!.filter(node => node !== heading)
    return { section, heading, inner, needs: needed(statements, new Set(inner.flatMap(node => namesInMarkup(node))), new Set(inner.flatMap(refsInMarkup))) }
  })
  // `useShortcuts('Messages', …)` works on the demo, but no markup names it: where no example has it, the first one does.
  const own = declaredHere(statements)
  const left = statements.filter(statement => statement.arranges && statement.uses.some(name => own.has(name)) && sections.every(({ needs }) => !needs.kept.has(statement)))
  if (left.length > 0 && sections[0]) sections[0].needs = needed(statements, new Set([...sections[0].needs.wanted, ...left.flatMap(({ uses }) => uses)]), new Set(sections[0].inner.flatMap(refsInMarkup)), left)
  return sections.map(({ section, heading, inner, needs }) => {
    const markup = inner.length > 0 ? text.slice(inner[0]!.loc.start.offset, inner.at(-1)!.loc.end.offset) : ''
    // The first line starts behind its own indentation: give it back before taking all of it away.
    const lead = /[ \t]*$/.exec(text.slice(0, inner[0]?.loc.start.offset ?? 0))![0]
    // A class of the section (a row, a gap) belongs to the example as well: it moves to a box around it.
    const box = section.props!.find(({ type, name }) => type === attribute && name === 'class')?.value?.content
    const body = dedent(lead + markup)
    const classes = new Set([...(box ?? '').split(/\s+/), ...inner.flatMap(classesInMarkup)])
    const tags = new Set(inner.flatMap(tagsInMarkup))
    const script = asScript(statements, needs)
    return {
      // A count in a heading is no part of its name.
      title: (heading?.children ?? []).map(child => child.loc.source).join('').replace(/\s*\(?\{\{.*?\}\}\)?/g, '').trim(),
      template: box ? `<div class="${box}">\n${indent(body, '  ')}\n</div>` : body,
      script,
      style: rules.filter(rule => dresses(rule, classes, tags)).join('\n'),
      demoOnly: script.includes(" from '@/fake/"),
    }
  })
}

const namesIn = (expression: Expression | undefined): string[] =>
  !expression ? [] : expression.ast ? taken(expression.ast) : expression.ast === null ? [expression.content] : []

/** Every name a piece of markup takes from the script: component tags and expressions; not what its own loops and slots declare. */
function namesInMarkup(node: Node, around: ReadonlySet<string> = new Set()): string[] {
  const free = (names: readonly string[], bound: ReadonlySet<string>): string[] => names.filter(name => !bound.has(name))
  if (node.type === interpolation) return free(namesIn(node.content as Expression), around)
  if (node.type !== element) return []
  const loop = node.props!.find(({ forParseResult }) => forParseResult)?.forParseResult
  const slot = node.props!.find(({ type, name }) => type === directive && name === 'slot')?.exp
  const within = new Set([...around, ...[loop?.value, loop?.key, loop?.index, slot].flatMap(own => (own?.ast ? declared((own.ast as { params?: unknown }).params) : own ? [own.content] : []))])
  return [
    // `<save-button>` is SaveButton, as Vue reads it.
    ...(node.tag!.includes('-') ? [pascal(node.tag!)] : /[A-Z]/.test(node.tag!) ? [node.tag!] : []),
    ...free(namesIn(loop?.source), around),
    ...free(node.props!.filter(({ type }) => type === directive).flatMap(({ name, exp, arg }) => {
      const short = !exp && name === 'bind' && arg?.isStatic ? [camel(arg.content)] : []
      return [`v${name[0]!.toUpperCase()}${name.slice(1)}`, ...(name === 'for' ? [] : namesIn(exp)), ...short, ...(arg && !arg.isStatic ? namesIn(arg) : [])]
    }), within),
    ...node.children!.flatMap(child => namesInMarkup(child, within)),
  ]
}

/** An element's `ref` brings its variable only along with a statement that works on it. */
function refsInMarkup(node: Node): string[] {
  if (node.type !== element) return []
  return [...node.props!.flatMap(({ type, name, value }) => (type === attribute && name === 'ref' && value ? [value.content] : [])), ...node.children!.flatMap(refsInMarkup)]
}

function classesInMarkup(node: Node): string[] {
  if (node.type !== element) return []
  return [...node.props!.flatMap(({ name, value, exp }) => name === 'class' ? (value?.content ?? '').split(/\s+/) : exp && name === 'bind' ? exp.loc.source.match(/[A-Za-z_][\w-]*/g) ?? [] : []), ...node.children!.flatMap(classesInMarkup)]
}

const tagsInMarkup = (node: Node): string[] => (node.type === element ? [node.tag!, ...node.children!.flatMap(tagsInMarkup)] : [])

/** Whether a rule is for this markup: it names one of its classes, or without any class nothing but its elements. */
function dresses(rule: string, classes: ReadonlySet<string>, tags: ReadonlySet<string>): boolean {
  const selectors = [...rule.matchAll(/([^{};]+)\{/g)].flatMap(([, text]) => (text!.trim().startsWith('@') ? [] : text!.split(',')))
  return selectors.some(selector => {
    const named = [...selector.matchAll(/\.([A-Za-z_][\w-]*)/g)].map(([, name]) => name!)
    if (named.length > 0) return named.some(name => classes.has(name))
    const elements = [...selector.replace(/\[[^\]]*\]|::?[\w-]+(\([^)]*\))?/g, '').matchAll(/(?<![\w-])[a-z][\w-]*/g)].map(([name]) => name)
    return elements.length > 0 && elements.every(name => tags.has(name))
  })
}

/** The top level rules of a style sheet, an at-rule with all it holds as one. */
function readRules(css: string): string[] {
  const out: string[] = []
  let depth = 0
  let from = 0
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '')
  for (let index = 0; index < bare.length; index += 1) {
    if (bare[index] === '{') depth += 1
    if (bare[index] !== '}') continue
    depth -= 1
    if (depth === 0) { out.push(dedent(bare.slice(from, index + 1).replace(/^\s*\n/, ''))); from = index + 1 }
  }
  return out
}

const pascal = (tag: string): string => camel(`-${tag}`)
const camel = (name: string): string => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

interface Statement {
  text: string
  declares: string[]
  uses: string[]
  /** What it changes by itself, a timer that counts on, or when it is called, a function. */
  changes?: string[]
  /** It hears what no markup says, a new address: `window.addEventListener('hashchange', arrive)`. */
  hears?: boolean
  /** `useI18n({ messages })`: how the keys of the texts it brings begin, `theatre` for `theatre.people.title`. */
  texts?: string[]
  /** `const { form, busy } = …`: the names of the pattern one by one, so an example takes only those it uses. */
  pattern?: { from: number; to: number; object: boolean; parts: { names: string[]; text: string }[] }
  /** `provideUndo()`: what an application does once, in its root. */
  once?: boolean
  /** `useShortcuts('Messages', …)`: it sets something up and gives nothing back. */
  arranges?: boolean
  /** `provide(key, …)`: everything on the page gets it. */
  provides?: boolean
  /** An import: its specifiers by local name, and where they come from. */
  imported?: { from: string; type: boolean; parts: { local: string; text: string; kind: 'default' | 'named' | 'all' }[] }
}

function readStatements(script: string, file: string): Statement[] {
  const { program } = babelParse(script, { sourceType: 'module', plugins: ['typescript'] })
  return program.body.map((node, index): Statement => {
    // A comment above a statement belongs to it.
    const lead = node.leadingComments?.[0]?.start ?? node.start!
    const from = index > 0 ? Math.max(lead, program.body[index - 1]!.end!) : lead
    const text = script.slice(from, node.end!).trim()
    if (node.type === 'ImportDeclaration') {
      const parts = node.specifiers.map(specifier => ({
        local: specifier.local.name,
        text: specifier.type === 'ImportSpecifier' ? script.slice(specifier.start!, specifier.end!) : specifier.type === 'ImportDefaultSpecifier' ? specifier.local.name : `* as ${specifier.local.name}`,
        kind: specifier.type === 'ImportSpecifier' ? 'named' as const : specifier.type === 'ImportDefaultSpecifier' ? 'default' as const : 'all' as const,
      }))
      return { text, declares: parts.map(({ local }) => local), uses: [], imported: { from: inProject(node.source.value, file), type: node.importKind === 'type', parts } }
    }
    const declares = 'id' in node && node.id && 'name' in node.id ? [String(node.id.name)] : declared(node)
    const once = node.type === 'ExpressionStatement' && node.expression.type === 'CallExpression' && node.expression.arguments.length === 0
    const changes = declares.length === 0 || node.type === 'FunctionDeclaration' ? written(node) : []
    const uses = taken(node).filter(name => !declares.includes(name))
    const calls = node.type === 'ExpressionStatement' && node.expression.type === 'CallExpression' && node.expression.callee.type === 'Identifier' ? node.expression.callee.name : ''
    const arranges = /^use[A-Z]/.test(calls)
    const texts = calls === 'useI18n' && node.type === 'ExpressionStatement' ? textsIn(node.expression) : []
    const id = node.type === 'VariableDeclaration' && node.declarations.length === 1 ? node.declarations[0]!.id : undefined
    const parts = id?.type === 'ObjectPattern' ? id.properties : id?.type === 'ArrayPattern' ? id.elements : []
    if (!id || parts.length === 0 || (id.type === 'ObjectPattern' && parts.some(part => part?.type === 'RestElement')) || ('typeAnnotation' in id && id.typeAnnotation)) return { text, declares, uses, changes, once, arranges, provides: calls === 'provide', hears: declares.length === 0 && text.includes('EventListener('), texts }
    const begins = script.indexOf(text, from)
    return { text, declares, uses, pattern: { from: id.start! - begins, to: id.end! - begins, object: id.type === 'ObjectPattern', parts: parts.map(part => ({ names: declared(part), text: part ? script.slice(part.start!, part.end!) : '' })) } }
  })
}

/** How the keys of the texts in `useI18n({ messages: { en: { theatre: … } } })` begin: `theatre`. */
interface Field { key?: { name?: string; value?: string }; value?: { properties?: Field[] } }
function textsIn(call: unknown): string[] {
  const [options] = (call as { arguments: Field['value'][] }).arguments
  const messages = options?.properties?.find(({ key }) => key?.name === 'messages')?.value
  return (messages?.properties ?? []).flatMap(({ value }) => value?.properties ?? []).map(({ key }) => key?.name ?? key?.value ?? '')
}

const declaredHere = (statements: readonly Statement[]): Set<string> => new Set(statements.flatMap(({ declares, imported }) => (imported ? [] : declares)))

interface Needs { kept: ReadonlySet<Statement>; wanted: ReadonlySet<string> }

/** The names, and all that what declares them is made of. */
function madeOf(statements: readonly Statement[], names: readonly string[]): ReadonlySet<string> {
  const all = new Set(names)
  // A name that is added while it runs has its turn as well.
  for (const name of all) for (const { declares, uses } of statements) if (declares.includes(name)) for (const each of uses) all.add(each)
  return all
}

/** The statements that declare the names, and what those need in turn; `also` comes along in any case. */
function needed(statements: readonly Statement[], names: ReadonlySet<string>, refs: ReadonlySet<string>, also: readonly Statement[] = []): Needs {
  const kept = new Set(also)
  const wanted = new Set(names)
  const own = declaredHere(statements)
  for (let grew = true; grew;) {
    grew = false
    for (const statement of statements) {
      if (kept.has(statement) || statement.imported) continue
      // A statement that declares nothing (a watcher, a timer) comes along once all it works on is there, or
      // when it changes something that is: a bar that moves in the demo moves in the example.
      const worksOn = statement.uses.filter(name => own.has(name))
      // One that works on nothing of the demo is for all of it: without `provideUndo()` no example of a page starts. One on an element is for where that is.
      const elements = [...statement.text.matchAll(/useTemplateRef(?:<[^(]*>)?\('([^']+)'\)/g)].map(([, name]) => name!)
      const all = [...worksOn, ...elements]
      const effect = statement.declares.length === 0 && (
        (all.length > 0 || statement.once) && all.every(name => wanted.has(name) || refs.has(name))
        // One on an element that stands here brings what else it works with.
        || worksOn.some(name => refs.has(name))
        || statement.changes?.some(name => wanted.has(name))
        // What hears the window does its work in a function: it is for the markup that shows what that changes.
        || statement.hears && statements.some(({ declares, changes }) => declares.some(name => worksOn.includes(name)) && changes?.some(name => names.has(name)))
        // Texts belong to what names them by their key.
        || statement.texts?.some(text => [...kept].some(({ text: code }) => code.includes(`'${text}.`)))
        // What is provided reaches all of the page: it belongs to what has a part of it in hand, the call it answers.
        || statement.provides && [...madeOf(statements, worksOn)].some(name => own.has(name) && wanted.has(name)))
      if (!effect && !statement.declares.some(name => wanted.has(name))) continue
      kept.add(statement)
      for (const name of statement.uses) wanted.add(name)
      grew = true
    }
  }
  return { kept, wanted }
}

/** What an example needs, written in the order of the demo. */
function asScript(statements: readonly Statement[], { kept, wanted }: Needs): string {
  const imports = statements.flatMap(({ imported }) => {
    const parts = imported?.parts.filter(({ local }) => wanted.has(local)) ?? []
    if (!imported || parts.length === 0) return []
    const named = parts.filter(({ kind }) => kind === 'named').map(({ text }) => text)
    const clause = [...parts.filter(({ kind }) => kind !== 'named').map(({ text }) => text), ...(named.length > 0 ? [`{ ${named.join(', ')} }`] : [])].join(', ')
    return [clientImports(`import ${imported.type ? 'type ' : ''}${clause} from '${imported.from}'`)]
  })
  const rest = statements.filter(statement => kept.has(statement)).map(({ text, pattern }) => {
    if (!pattern || pattern.parts.every(({ names }) => names.some(name => wanted.has(name)))) return text
    const used = pattern.parts.map(part => (part.names.some(name => wanted.has(name)) ? part.text : ''))
    const list = pattern.object ? `{ ${used.filter(Boolean).join(', ')} }` : `[${used.join(', ').replace(/(, )+$/, '')}]`
    return text.slice(0, pattern.from) + list + text.slice(pattern.to)
  })
  return [imports.join('\n'), rest.join('\n')].filter(Boolean).join('\n\n')
}

/** An import as a project writes it: `./Button.vue` of ui/Button is `@/ui/Button/Button.vue`, the generated client is `@/api/api`. */
function inProject(from: string, file: string): string {
  if (from === '@/fake/api') return '@/api/api'
  return from.startsWith('.') ? `@/${posix.join(posix.dirname(file), from)}` : from
}

function dedent(text: string): string {
  const lines = text.replace(/\s+$/, '').split('\n')
  const depth = Math.min(...lines.filter(line => line.trim() !== '').map(line => /^\s*/.exec(line)![0].length))
  return lines.map(line => line.slice(Number.isFinite(depth) ? depth : 0)).join('\n')
}

function indent(text: string, by: string): string {
  return text.split('\n').map(line => (line ? by + line : line)).join('\n')
}
