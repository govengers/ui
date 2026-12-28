import { describe, expect, mock, test } from 'bun:test'
import { join } from 'node:path'
import { effectScope, nextTick, ref } from 'vue'
import { foundation } from '../../../../scripts/contract'
import { collect } from '../../../../scripts/pieces/data'
import { samples } from '../../samples'
import { home } from '../files/prompts'
import type { Kind } from './tasks'

// The pages of the pieces, which Vite makes (scripts/pieces/plugin.ts).
const all = collect(join(import.meta.dir, '..', '..', '..', '..'))
await mock.module('virtual:previews', () => ({ previews: {}, pages: { ...Object.fromEntries(all.entries.map(({ path }) => [path, () => Promise.resolve({ piece: all.piece(path) })])), 'ui/Lost': () => Promise.reject(new Error('gone')) } }))
const { askedFor, choices, firsts, kinds, useTask } = await import('./tasks')

/** What the page shows once the copy order of the piece is there. */
async function told(kind: Kind, choice: string) {
  const scope = effectScope()
  const task = scope.run(() => useTask(ref(kind), ref(choice)))!
  for (let turn = 0; turn < 50 && task.steps.value.some(({ does }) => does.includes('and what it needs')); turn += 1) await Bun.sleep(20)
  await nextTick()
  const said = { prompt: task.prompt.value, steps: task.steps.value }
  scope.stop()
  return said
}

describe('what an agent is asked for', () => {
  test('every kind has a text with an address, and three steps with a file each', async () => {
    for (const { value } of kinds) {
      const { prompt, steps } = await told(value, firsts[value])
      expect([value, prompt.includes(home), steps.length]).toEqual([value, true, 3])
      expect(steps.every(({ file }) => file !== '' && !file.startsWith('/'))).toBe(true)
    }
  })
  test('what the first piece brings along is counted as it is', async () => {
    expect((await told('piece', 'ui/Button')).steps[2]!.does).toContain(`${foundation.length} files more`)
  })
  test('a piece says what it brings', async () => {
    const { steps, prompt } = await told('piece', 'ui/Button')
    expect(steps[0]!.file).toBe('ui/Button.md')
    expect(steps[1]!.run).toBe('node copy.mjs Button')
    expect(steps[2]!.does).toMatch(/^That writes [1-9]\d* files, [\d.]+ kB: Button/)
    expect(prompt).toContain('node copy.mjs Button')
  })
  test('until its files are known, and when they cannot be read, both texts say so instead of counting none', async () => {
    const scope = effectScope()
    const { steps, prompt } = scope.run(() => useTask(ref('piece'), ref('ui/Lost')))!
    await Bun.sleep(5)
    expect(steps.value[2]!.does).toStartWith('That writes Lost and what it needs.')
    expect(prompt.value).toContain('It writes Lost and what it needs to src/ui')
    scope.stop()
  })
  test('an address with something unknown falls back to what can be shown, and says what is missing', () => {
    expect(askedFor({ for: 'piece', with: 'ui/Nothing' }, 'slate')).toEqual({ kind: 'piece', choice: firsts.piece, missing: 'Nothing' })
    expect(askedFor({ for: 'look', with: 'signal' }, 'slate')).toEqual({ kind: 'look', choice: 'signal' })
    expect(askedFor({ for: 'look' }, 'slate').choice).toBe('slate')
    expect(askedFor({ for: 'cake' }, 'slate')).toEqual({ kind: 'collection', choice: '' })
    expect(choices.app.length).toBe(samples.length)
    for (const kind of ['page', 'piece'] as const) expect(choices[kind].some(({ value }) => value === firsts[kind])).toBe(true)
  })
})
