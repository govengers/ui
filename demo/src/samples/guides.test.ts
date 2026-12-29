// <id>.md beside a sample is what an agent reads first: what it names is there, and it stays short.
import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '../../..')
const pieces = ['ui', 'ui/blocks'].flatMap((folder) => readdirSync(join(root, folder)))
const guides = readdirSync(import.meta.dir).filter((name) => name.endsWith('.md') && name !== 'README.md')

describe.each(guides)('%s', (guide) => {
  const text = readFileSync(join(import.meta.dir, guide), 'utf8')
  const named = [...text.matchAll(/`([^`]+)`/g)].map(([, name]) => name!)

  test('every file and every piece it names is there', () => {
    const folders = [join(import.meta.dir, guide.replace('.md', '')), import.meta.dir, root, join(root, 'patterns')]
    const files = named.filter((name) => /^(?!ui\/|\/)[\w./-]+(\.(ts|vue|md)|\/)$/.test(name))
    expect(files.length).toBeGreaterThan(30)
    expect(files.filter((name) => !folders.some((folder) => existsSync(join(folder, name))))).toEqual([])
    const composed = named.filter((name) => /^[A-Z][a-zA-Z]+$/.test(name))
    expect(composed.length).toBeGreaterThan(20)
    expect(composed.filter((name) => !pieces.includes(name))).toEqual([])
  })

  test('it can be read in one go', () => {
    expect(new Blob([text]).size).toBeLessThan(6 * 1024)
  })
})
