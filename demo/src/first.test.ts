import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { headScript, samplesOf } from '../plugins/head'
import { applications, first, type Known } from './first'
import { samples } from './samples'

const known: Known = { looks: ['neutral', 'ledger', 'slate', 'soft'], samples: [{ id: 'accounting', look: 'ledger' }, { id: 'agents', look: 'slate', theme: 'dark', density: 'compact' }], home: ['accounting', 'agents'] }
const nothing = (): null => null
const kept = (values: Record<string, string>) => (key: string): string | null => values[key] ?? null

test('the address counts first, then what the person chose, then what the page stands in', () => {
  expect(first('ui/Button', '', nothing, known)).toEqual({ look: 'neutral', theme: 'auto', density: 'comfortable', motion: 'system', chosen: false, themeChosen: false, densityChosen: false })
  expect(first('ui/Button', '', kept({ preset: 'soft', theme: 'dark' }), known)).toMatchObject({ look: 'soft', theme: 'dark', chosen: true })
  expect(first('ui/Button', '?look=slate&theme=light&density=compact', kept({ preset: 'soft', theme: 'dark' }), known)).toMatchObject({ look: 'slate', theme: 'light', density: 'compact', chosen: true, densityChosen: true })
  expect(first('ui/Button', '', kept({ density: 'comfortable' }), known)).toMatchObject({ density: 'comfortable', densityChosen: true })
  expect(first('ui/Button', '?look=nothing', kept({ preset: 'gone' }), known)).toMatchObject({ look: 'neutral', chosen: false })
})

test('the home page wears the look of its application until somebody chose one', () => {
  expect(first('', '', nothing, known)).toMatchObject({ look: 'ledger', chosen: false })
  expect(first('', '?app=agents', nothing, known)).toMatchObject({ look: 'slate', theme: 'dark', chosen: false, themeChosen: false })
  expect(first('', '?app=agents', kept({ theme: 'light' }), known)).toMatchObject({ look: 'slate', theme: 'light', themeChosen: true })
  expect(first('', '?app=agents', kept({ preset: 'soft' }), known)).toMatchObject({ look: 'soft', chosen: true })
})

test('an application takes its own, never what the site remembers; the bar around it stays neutral', () => {
  const site = kept({ preset: 'soft', density: 'comfortable', motion: 'reduced' })
  expect(first('app/agents/runs/4', '?bare=1', site, known)).toMatchObject({ look: 'slate', theme: 'dark', density: 'compact', motion: 'reduced' })
  expect(first('app/agents/', '?bare=1&look=ledger&theme=light', site, known)).toMatchObject({ look: 'ledger', theme: 'light' })
  expect(first('app/agents/', '?look=ledger', site, known)).toMatchObject({ look: 'neutral', density: 'compact' })
})

test('the head knows the same applications as the list', () => {
  const source = readFileSync(join(import.meta.dir, 'samples', 'index.ts'), 'utf8')
  // The head reads id, look, theme and density as text: each on a line of its own, indented by four.
  expect(samplesOf(source)).toEqual(samples.map(({ id, look, theme, density }) => ({ id, look, theme, density })))
  expect(applications(samples).length).toBeGreaterThan(0)
})

test('the script in the head stands alone: it sets the page up and writes the links of the look', () => {
  const written: string[] = []
  const root = { dataset: {} as Record<string, string> }
  const run = new Function('location', 'localStorage', 'document', headScript('/ui/', known, { neutral: ['/n.css'], ledger: ['/l.css', '/f.css', '/a.woff2'], slate: ['/s.css'], soft: ['/o.css'] }))
  run({ pathname: '/ui/looks', search: '?look=ledger&theme=dark' }, { getItem: () => { throw new Error('blocked') } }, { documentElement: root, write: (text: string) => written.push(text) })
  expect(root.dataset).toEqual({ theme: 'dark' })
  expect(written.join('')).toBe('<link rel="preload" href="/a.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/f.css" data-first><link rel="stylesheet" href="/l.css" data-first>')
})
