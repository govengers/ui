// Cuts a demo into its examples: every `<section>` with its `<h2>` as the title, its template, and
// the part of the demo's script that this section uses, so an example is complete on its own. The
// site shows them, the published files carry them. Compiler parts come with Vue.

import { posix } from 'node:path'
import { babelParse, parse } from 'vue/compiler-sfc'
import { clientImports } from './client'

export interface Example {
  /** The heading of the section, "Sending an invoice". */
  title: string
  /** The markup below the heading. */
  template: string
  /** The imports and statements the markup needs, with import paths as a project has them; empty when it needs none. */
  script: string
  /** The rules of the demo's own style that the markup's classes need. */
  style: string
  /** It drives the demonstrator's fake server (`@/fake/`), which a project does not have: to look at, not to paste. */
  demoOnly: boolean
}

/** The nodes of a template that matter here: elements, interpolations, and the expressions of directives. */
interface Node { type: number; tag?: string; props?: Attribute[]; children?: Node[]; content?: { loc: { source: string } } | string; loc: { source: string; start: { offset: number }; end: { offset: number } } }
interface Attribute { type: number; name: string; value?: { content: string }; exp?: { loc: { source: string } }; arg?: { isStatic: boolean; loc: { source: string } } }
const element = 1
const interpolation = 5
const attribute = 6
const directive = 7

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
  return roots.filter(node => node.tag === 'section').map(section => {
    const heading = section.children!.find(node => node.tag === 'h2')
    const inner = section.children!.filter(node => node !== heading)
    const markup = inner.length > 0 ? text.slice(inner[0]!.loc.start.offset, inner.at(-1)!.loc.end.offset) : ''
    // The first line starts behind its own indentation: give it back before taking all of it away.
    const lead = /[ \t]*$/.exec(text.slice(0, inner[0]?.loc.start.offset ?? 0))![0]
    // A class of the section (a row, a gap) belongs to the example as well: it moves to a box around it.
    const box = section.props!.find(({ type, name }) => type === attribute && name === 'class')?.value?.content
    const body = dedent(lead + markup)
    const classes = new Set([...(box ?? '').split(/\s+/), ...inner.flatMap(classesInMarkup)])
    const script = needed(statements, new Set(inner.flatMap(namesInMarkup)))
    return {
      // A count in a heading is no part of its name.
      title: (heading?.children ?? []).map(child => child.loc.source).join('').replace(/\s*\(?\{\{.*?\}\}\)?/g, '').trim(),
      template: box ? `<div class="${box}">\n${indent(body, '  ')}\n</div>` : body,
      script,
      style: rules.filter(rule => [...rule.slice(0, rule.lastIndexOf('{')).matchAll(/\.([A-Za-z_][\w-]*)/g)].some(([, name]) => classes.has(name!))).join('\n'),
      demoOnly: script.includes(" from '@/fake/"),
    }
  })
}

/** Every name a piece of markup may take from the script: component tags, expressions, template refs. */
function namesInMarkup(node: Node): string[] {
  if (node.type === interpolation) return identifiers((node.content as { loc: { source: string } }).loc.source)
  if (node.type !== element) return []
  return [
    node.tag!,
    ...node.props!.flatMap(({ type, name, value, exp, arg }) => type === directive
      ? [`v${name[0]!.toUpperCase()}${name.slice(1)}`, ...identifiers(exp?.loc.source ?? (arg?.isStatic && name === 'bind' ? camel(arg.loc.source) : '')), ...(arg && !arg.isStatic ? identifiers(arg.loc.source) : [])]
      : name === 'ref' && value ? [value.content] : []),
    ...node.children!.flatMap(namesInMarkup),
  ]
}

function classesInMarkup(node: Node): string[] {
  if (node.type !== element) return []
  return [...node.props!.flatMap(({ name, value, exp }) => name === 'class' ? (value?.content ?? '').split(/\s+/) : exp && name === 'bind' ? exp.loc.source.match(/[A-Za-z_][\w-]*/g) ?? [] : []), ...node.children!.flatMap(classesInMarkup)]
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

const camel = (name: string): string => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

/** The names in a piece of code that are not members or strings. Too many is harmless: only declared ones count. */
function identifiers(code: string): string[] {
  // In one go: the two slashes of an address in a string begin no comment.
  const bare = code.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, found => (found[0] === '/' ? '' : found[0] === '`' ? found.replaceAll('//', ' ') : '""'))
  return bare.match(/(?<![\w$]|(?<!\.\.)\.)[A-Za-z_$][\w$]*/g) ?? []
}

interface Statement {
  text: string
  declares: string[]
  uses: string[]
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
    const declares = node.type === 'VariableDeclaration' ? node.declarations.flatMap(({ id }) => identifiers(script.slice(id.start!, 'typeAnnotation' in id && id.typeAnnotation ? id.typeAnnotation.start! : id.end!)))
      : 'id' in node && node.id && 'name' in node.id ? [String(node.id.name)] : []
    return { text, declares, uses: identifiers(text) }
  })
}

/** The statements that declare the names, and what those need in turn, in the order of the demo. */
function needed(statements: readonly Statement[], names: Set<string>): string {
  const kept = new Set<Statement>()
  const wanted = new Set(names)
  const own = new Set(statements.flatMap(({ declares, imported }) => (imported ? [] : declares)))
  for (let grew = true; grew;) {
    grew = false
    for (const statement of statements) {
      if (kept.has(statement) || statement.imported) continue
      // A statement that declares nothing (a watcher, a timer) comes along once all it works on is there.
      const worksOn = statement.uses.filter(name => own.has(name))
      const effect = statement.declares.length === 0 && worksOn.length > 0 && worksOn.every(name => wanted.has(name))
      if (!effect && !statement.declares.some(name => wanted.has(name))) continue
      kept.add(statement)
      for (const name of statement.uses) wanted.add(name)
      grew = true
    }
  }
  const imports = statements.flatMap(({ imported }) => {
    const parts = imported?.parts.filter(({ local }) => wanted.has(local)) ?? []
    if (!imported || parts.length === 0) return []
    const named = parts.filter(({ kind }) => kind === 'named').map(({ text }) => text)
    const clause = [...parts.filter(({ kind }) => kind !== 'named').map(({ text }) => text), ...(named.length > 0 ? [`{ ${named.join(', ')} }`] : [])].join(', ')
    return [clientImports(`import ${imported.type ? 'type ' : ''}${clause} from '${imported.from}'`)]
  })
  const rest = statements.filter(statement => kept.has(statement)).map(({ text }) => text)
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
