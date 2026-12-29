import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { needs } from './needs'

const root = join(import.meta.dir, '..')

/** `name (3): a b c` as its items. */
function items(lines: readonly string[], name: string): string[] {
  return lines.find(line => line.startsWith(name))!.replace(/^[^:]*: /, '').split(' ')
}

describe('needs', () => {
  test('a block: what it uses comes first, each once, with files that exist', () => {
    const lines = needs(root, ['SearchTable'])
    const order = items(lines, 'pieces')
    expect(order.at(-1)).toBe('SearchTable')
    expect(order.filter(name => ['Icon', 'Button', 'Pagination'].includes(name))).toEqual(['Icon', 'Button', 'Pagination'])
    expect(new Set(order).size).toBe(order.length)
    expect(items(lines, 'packages')).toContain('vue-i18n')
    expect(items(lines, 'messages')).toContain('ui.rowsPerPage')
    const files = lines.filter(line => line.startsWith('  ')).map(line => line.trim())
    expect(files).toContain('ui/blocks/SearchTable/SearchTable.vue')
    expect(files.filter(file => !existsSync(join(root, file)))).toEqual([])
    expect(files.filter(file => /\.(md|demo\.vue|test\.ts)$/.test(file))).toEqual([])
  })

  test('what every project starts with is said, also to somebody who asks for the tokens', () => {
    expect(items(needs(root, ['tokens']), 'there before')).toEqual(['ui/tokens.css', 'ui/base.css', 'ui/motion.css', 'ui/messages.ts'])
  })

  test('two pieces share what both use', () => {
    const order = items(needs(root, ['Select', 'Input']), 'pieces')
    expect(order.filter(name => name === 'Field')).toHaveLength(1)
    expect(order).toContain('Select')
    expect(order).toContain('Input')
  })

  test('says which name is no piece and what may be meant', () => {
    expect(() => needs(root, ['dropdown'])).toThrow(/no such piece: dropdown \(.*Menu/)
    expect(() => needs(root, ['Nope'])).toThrow('no such piece: Nope')
    expect(() => needs(root, [])).toThrow('name a piece')
  })
})
