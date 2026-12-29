import { Glob } from 'bun'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { aliases, drawing, icons } from './icons'
import { iconGroups } from './names'

const names = Object.keys(icons)

/** What stands under "## Names" on the card, from names.ts: `trash` delete; `undo-2` undo. */
const cardList = iconGroups.map(({ title, icons: own }) => `- **${title}**: ${Object.entries(own).map(([name, [use]]) => `\`${name}\` ${use}`).join('; ')}.`).join('\n')

test('every icon stands once in names.ts, so the demo finds it and the card lists it', () => {
  const grouped = iconGroups.flatMap((group) => Object.keys(group.icons))
  expect(grouped.sort()).toEqual([...names].sort())
  expect(names).toEqual([...names].sort())
})

test('the card lists every name with what it stands for (paste the expected lines when this fails)', () => {
  const card = readFileSync(join(import.meta.dir, 'Icon.md'), 'utf8')
  expect(card.match(/^## Names\n[\s\S]*?(^- [\s\S]*?)\n\n/m)?.[1]).toBe(cardList)
})

test('a drawing holds shapes and coordinates only: no colour, no class, no script', () => {
  const shape = /^(<(path|circle|rect|line|polyline|polygon|ellipse)( (d|points|cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|width|height)="[-\dA-Za-z., ]+"| fill="currentColor")+\/>)+$/
  expect(names.filter((name) => !shape.test(icons[name as keyof typeof icons]))).toEqual([])
})

test('a former name draws the current icon and hides none', () => {
  for (const [former, current] of Object.entries(aliases)) {
    expect(names).not.toContain(former)
    expect(drawing(former)).toBe(icons[current])
  }
})

test('a name from data that is no icon draws nothing, also one every object has', () => {
  expect(['kitten', 'constructor', 'toString', ''].map(drawing)).toEqual([undefined, undefined, undefined, undefined])
})

test('the collection itself says the current names: a former one is for older copies', () => {
  const root = join(import.meta.dir, '..', '..')
  const former = Object.keys(aliases).map((name) => name.replaceAll('-', '\\-')).join('|')
  // Where only an icon is meant: `<Icon name="…">`, a choice in `:name`, `icon: '…'`, `icon="…"`; a name with a hyphen is one anywhere.
  const said = new RegExp(`<Icon\\b[^>]*?\\sname="(${former})"|<Icon\\b[^>]*?\\s:name="[^"]*'(${former})'|\\bicon(?:: |=)['"](${former})['"]|['"](${Object.keys(aliases).filter((name) => name.includes('-')).join('|')})['"]`, 'g')
  const found = ['ui', 'pages', 'demo/src', 'templates'].flatMap((directory) => [...new Glob('**/*.{vue,ts,md}').scanSync(join(root, directory))].map((file) => join(directory, file)))
    .filter((file) => !file.startsWith('ui/Icon/'))
    .flatMap((file) => [...readFileSync(join(root, file), 'utf8').matchAll(said)].map(([, ...names]) => `${file}: ${names.find(Boolean)}`))
  expect(found).toEqual([])
})
