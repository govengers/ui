// Every `<template #name>` in a piece, a page or the demo has a slot of that name to go to. Vue drops one
// that has none without a word, and vue-tsc says nothing: a Dialog whose slot was renamed asked a question and
// offered no answer.
import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parse } from 'vue/compiler-sfc'
import { readCards } from './cards'
import { readContract } from './contract'

const root = join(import.meta.dir, '..')

interface Node { type: number; tag?: string; props?: Prop[]; children?: Node[] }
interface Prop { type: number; name: string; arg?: { content: string; isStatic: boolean }; value?: { content: string }; loc: { start: { line: number } } }
const read = (file: string) => {
  const { descriptor } = parse(readFileSync(file, 'utf8'))
  return { ast: descriptor.template?.ast as Node | undefined, code: `${descriptor.scriptSetup?.content ?? ''}${descriptor.script?.content ?? ''}` }
}
const each = (node: Node, visit: (node: Node) => void): void => {
  visit(node)
  for (const child of node.children ?? []) each(child, visit)
}

const cards = readCards(root)
/** What the card says of a component that works its slots out: fixed names, and `cell-<key>` for those made from a key. */
const described = new Map(cards.filter(({ tier, component }) => tier !== 'pattern' && component).map(card => [join(root, card.component!), () => readContract(root, card, cards).slots.filter(({ of }) => of === undefined).map(({ name }) => name)]))

const known = new Map<string, readonly string[] | undefined>()
/** The names a component offers. One that works them out (`<slot :name>`, slots handed on) is asked by its card; undefined where it has none. */
function slotsOf(file: string): readonly string[] | undefined {
  if (known.has(file)) return known.get(file)
  const { ast, code } = read(file)
  let open = /\bh\(|\$slots\[|slots\[/.test(code)
  const names = new Set<string>()
  if (ast) each(ast, ({ tag, props = [] }) => {
    if (tag !== 'slot') return
    if (props.some(({ type, name, arg }) => type === 7 && name === 'bind' && arg?.content === 'name')) open = true
    names.add(props.find(({ type, name }) => type === 6 && name === 'name')?.value?.content ?? 'default')
  })
  known.set(file, open ? described.get(file)?.() : [...names])
  return known.get(file)
}
/** Whether `name` is one of them, `cell-total` as `cell-<key>`. */
const has = (slots: readonly string[], name: string): boolean => slots.some(slot => slot === name || (slot.includes('<') && new RegExp(`^${slot.replace(/<[^>]*>/g, '.+')}$`).test(name)))

describe('a component that works some of its slots out', () => {
  const table = slotsOf(join(root, 'ui/Table/Table.vue'))!
  test('still has the names its card gives, those made from a key, and no other', () => {
    expect(['toolbar', 'cell-total', 'toolabr', 'cell'].map(name => has(table, name))).toEqual([true, true, false, false])
  })
})

test('what is put into a slot has one', () => {
  const lost: string[] = []
  for (const folder of ['ui', 'pages', 'demo/src']) for (const name of (readdirSync(join(root, folder), { recursive: true }) as string[]).filter(file => file.endsWith('.vue'))) {
    const file = join(root, folder, name)
    const { ast, code } = read(file)
    if (!ast) continue
    const imported = new Map([...code.matchAll(/import\s+(\w+)[^'"\n]*from\s+['"]([^'"]+\.vue)['"]/g)].map(([, as, from]) => [as!, from!.startsWith('@/') ? join(root, 'demo/src', from!.slice(2)) : join(dirname(file), from!)]))
    each(ast, ({ tag, props = [], children = [] }) => {
      const from = imported.get(tag ?? '')
      if (!from || !existsSync(from)) return
      const slots = slotsOf(from)
      if (!slots) return
      for (const { arg, loc } of [...props, ...children.filter(child => child.tag === 'template').flatMap(child => child.props ?? [])].filter(prop => prop.type === 7 && prop.name === 'slot')) {
        if (arg && !arg.isStatic) continue
        if (!has(slots, arg?.content ?? 'default')) lost.push(`${folder}/${name}:${loc.start.line} <${tag}> has no slot "${arg?.content ?? 'default'}"; it has ${[...slots].join(', ')}`)
      }
    })
  }
  expect(lost).toEqual([])
})
