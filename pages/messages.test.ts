// The texts of all pages and pieces in German speak to one person in one way: du. In the middle of a
// sentence a capital "Sie" or "Ihr" is always the other one.
import { expect, test } from 'bun:test'
import { Glob } from 'bun'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')

test('the German texts say du, everywhere', async () => {
  const files = ['ui/messages.ts', 'pages/*/messages.ts', 'demo/src/samples/**/messages{,.de}.ts'].flatMap(pattern => [...new Glob(pattern).scanSync(root)])
  expect(files.length).toBeGreaterThan(10)
  const formal: string[] = []
  for (const file of files) {
    const text = await Bun.file(join(root, file)).text()
    for (const [found] of text.matchAll(/[\wäöüß,;:–-]+ (?:Sie|Ihnen|Ihre?[nmrs]?)\b[^'\n]{0,30}/g)) formal.push(`${file}: ${found}`)
  }
  expect(formal).toEqual([])
})
