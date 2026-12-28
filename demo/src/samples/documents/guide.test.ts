// documents.md beside this folder is what an agent reads first: what it names is there, and it stays short.
import { expect, test } from 'bun:test'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '../../../..')
const text = await Bun.file(join(import.meta.dir, '../documents.md')).text()
const named = [...text.matchAll(/`([^`]+)`/g)].map(([, name]) => name!)

test('every file and every piece the guide names is there', () => {
  const pieces = ['ui', 'ui/blocks'].flatMap((folder) => readdirSync(join(root, folder)))
  const files = named.filter((name) => /^(?!ui\/)[\w./-]+(\.(ts|vue|md)|\/)$/.test(name))
  expect(files.length).toBeGreaterThan(30)
  expect(files.filter((name) => ![import.meta.dir, join(import.meta.dir, '..'), root, join(root, 'patterns')].some((folder) => existsSync(join(folder, name))))).toEqual([])
  const composed = named.filter((name) => /^[A-Z][a-zA-Z]+$/.test(name))
  expect(composed.length).toBeGreaterThan(20)
  expect(composed.filter((name) => !pieces.includes(name))).toEqual([])
})

test('it can be read in one go', () => {
  expect(new Blob([text]).size).toBeLessThan(6 * 1024)
})
