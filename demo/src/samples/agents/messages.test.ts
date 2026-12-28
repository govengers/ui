// Every sentence a command can answer with exists. They are named in the code by their last part only,
// so a typo would show the key to a person.
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { babelParse } from 'vue/compiler-sfc'
import { messages } from './messages'

const sources = (folder: string): string => readdirSync(join(import.meta.dir, folder)).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')).map((name) => readFileSync(join(import.meta.dir, folder, name), 'utf8')).join('\u0000')
const named = (text: string, call: RegExp): string[] => [...new Set([...text.matchAll(call)].map((match) => match[1]!))].sort()

test('what a command refuses or says has its sentence', () => {
  const code = sources('commands')
  const { said, refused } = messages.en.agents as { said: Record<string, string>; refused: Record<string, string> }
  const refusals = named(code, /refuse\('(\w+)'/g)
  expect(refusals.length).toBeGreaterThan(20)
  expect(refusals.filter((key) => !(key in refused))).toEqual([])
  // done(state, 'key', ...), read as code: the state before it is often a long call of its own. A key may be one of two.
  const sayings = new Set<string>()
  const words = (node: { type: string; value?: unknown; consequent?: never; alternate?: never } | undefined): void => {
    if (node?.type === 'StringLiteral') sayings.add(node.value as string)
    if (node?.type === 'ConditionalExpression') { words(node.consequent); words(node.alternate) }
  }
  const visit = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) return
    const { type, callee, arguments: given } = node as { type?: string; callee?: { name?: string }; arguments?: never[] }
    if (type === 'CallExpression' && callee?.name === 'done') words(given![1])
    for (const [key, inner] of Object.entries(node)) if (key !== 'loc') Array.isArray(inner) ? inner.forEach(visit) : visit(inner)
  }
  for (const file of code.split('\u0000')) visit(babelParse(file, { sourceType: 'module', plugins: ['typescript'] }).program)
  expect(sayings.size).toBeGreaterThan(20)
  expect([...sayings].filter((key) => !(key in said))).toEqual([])
  expect(Object.keys(said).filter((key) => !code.includes(`'${key}'`))).toEqual([])
})
