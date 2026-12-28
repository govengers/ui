import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { instruction, looks } from './looks'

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
  })
  test('the instruction names the preset, the login and both recipes', () => {
    const text = instruction(looks.find(look => look.preset === 'ledger')!)
    for (const part of ['ui/presets/ledger.css', 'ui/fonts/ledger.css', 'layout="top"', 'pattern "ruled"', 'FigureDashboard', 'ListPage']) expect(text).toContain(part)
    expect(instruction(looks[0]!)).toContain('without an aside')
  })
})
