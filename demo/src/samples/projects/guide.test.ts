// projects.md beside this folder is what an agent reads first: what it names is there, and it stays short.
import { expect, test } from 'bun:test'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '../../../..')
const text = await Bun.file(join(import.meta.dir, '../projects.md')).text()
const named = [...text.matchAll(/`([^`]+)`/g)].map(([, name]) => name!)

test('every file and every piece the guide names is there, and the views use the pieces', async () => {
  const files = named.filter((name) => /^(?!ui\/|demo\/|\/)[\w./-]+(\.(ts|vue)|\/)$/.test(name))
  expect(files.length).toBeGreaterThan(30)
  expect(files.filter((name) => !existsSync(join(import.meta.dir, name)))).toEqual([])
  const pieces = ['ui', 'ui/blocks'].flatMap((folder) => readdirSync(join(root, folder)))
  const composed = [...new Set(named.filter((name) => /^[A-Z][a-zA-Z]+$/.test(name) && name !== 'Date'))]
  expect(composed.filter((name) => !pieces.includes(name))).toEqual([])
  const sources = await Promise.all((readdirSync(import.meta.dir, { recursive: true }) as string[]).filter((name) => name.endsWith('.vue')).map((name) => Bun.file(join(import.meta.dir, name)).text()))
  expect(composed.filter((name) => name !== 'Tour' && !sources.some((source) => source.includes(`/${name}/`)))).toEqual([])
})

test('it can be read in one go', () => {
  expect(new Blob([text]).size).toBeLessThan(6 * 1024)
})
