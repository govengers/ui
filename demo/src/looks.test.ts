import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { instruction, looks } from './looks'
import { words } from './site/guides/words'

const root = join(import.meta.dir, '..', '..')

describe('looks', () => {
  test('every preset has one look and every look names pieces that exist', () => {
    const presets = readdirSync(join(root, 'ui', 'presets')).map(file => file.replace('.css', '')).sort()
    expect(looks.map(look => look.preset).sort()).toEqual(presets)
    for (const look of looks) for (const page of [look.dashboard, look.list]) expect(existsSync(join(root, 'pages', page, `${page}.vue`)), page).toBe(true)
  })
  test('the pattern card lists the same combinations', () => {
    const card = readFileSync(join(root, 'patterns', 'choosing-a-look.md'), 'utf8')
    for (const look of looks) expect(card).toContain(`| \`${look.preset}\` | ${look.suits} | ${look.shell} | ${look.pattern} | ${look.dashboard} | ${look.list} |`)
    for (const look of looks) expect(card).toContain(`| \`${look.preset}\` | ${words[look.preset]!.not.why} | \`${words[look.preset]!.not.take}\` |`)
  })
  test('the pages with pictures are said where the look is explained', () => {
    const card = readFileSync(join(root, 'patterns', 'choosing-a-look.md'), 'utf8')
    for (const look of looks.filter(({ pictures }) => pictures)) expect(card).toContain(`<${look.dashboard} pictures />`)
    expect(card).toContain('<DetailPage pictures />')
  })
  test('the instruction leads to the page of the look and its one command', () => {
    const text = instruction(looks.find(look => look.preset === 'ledger')!)
    for (const part of ['/looks/ledger.md', 'node copy.mjs start ledger']) expect(text).toContain(part)
  })
})
