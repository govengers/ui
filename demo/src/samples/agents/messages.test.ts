// Every sentence a command can answer with exists. They are named in the code by their last part only,
// so a typo would show the key to a person.
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { messages } from './messages'

const sources = (folder: string): string => readdirSync(join(import.meta.dir, folder)).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')).map((name) => readFileSync(join(import.meta.dir, folder, name), 'utf8')).join('\n')
const named = (text: string, call: RegExp): string[] => [...new Set([...text.matchAll(call)].map((match) => match[1]!))].sort()

test('what a command refuses or says has its sentence', () => {
  const code = sources('commands')
  const { said, refused } = messages.en.agents as { said: Record<string, string>; refused: Record<string, string> }
  const refusals = named(code, /refuse\('(\w+)'/g)
  expect(refusals.length).toBeGreaterThan(20)
  expect(refusals.filter((key) => !(key in refused))).toEqual([])
  // done(state, 'key', ...): the key is the last plain word before the parameters or the end.
  const sayings = named(code, /, '(\w+)'(?:, \{[^\n]*\})?\)\n/g).filter((key) => key in said)
  expect(sayings.length).toBeGreaterThan(20)
  expect(Object.keys(said).filter((key) => !code.includes(`'${key}'`))).toEqual([])
})
