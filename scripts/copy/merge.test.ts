import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { withIndex, withTexts, withTokens } from './merge'

const root = join(import.meta.dir, '..', '..')
const tokens = readFileSync(join(root, 'ui/tokens.css'), 'utf8')
const messages = readFileSync(join(root, 'ui/messages.ts'), 'utf8')

describe('tokens', () => {
  const css = `:root {\n  --ui-a: 1px; /* one */\n  --ui-b: calc(var(--ui-a) * 2);\n}\n:root[data-density="compact"] { --ui-b: 3px; }\n@media (pointer: coarse) {\n  :root { --ui-b: 44px; }\n  :root[data-density="compact"] { --ui-b: 44px; }\n}\n`

  test('a missing token comes with what it is made of, in every block that sets it', () => {
    const { css: out, added } = withTokens(':root {\n  --ui-c: 0;\n}\n', css, ['--ui-b'])
    expect(added).toEqual(['--ui-a', '--ui-b'])
    expect(out).toStartWith(':root {\n  --ui-c: 0;\n}\n')
    expect(out).toContain(':root {\n  --ui-a: 1px;\n  --ui-b: calc(var(--ui-a) * 2);\n}')
    expect(out).toContain('@media (pointer: coarse) {\n  :root {\n    --ui-b: 44px;\n  }\n}')
    expect(withTokens(out, css, ['--ui-b'])).toEqual({ css: out, added: [] })
  })

  test('a token the project set itself keeps its value, one nobody declares is left out', () => {
    expect(withTokens(':root { --ui-b: 9px; }', css, ['--ui-b', '--ui-nowhere'])).toEqual({ css: ':root { --ui-b: 9px; }', added: [] })
  })

  test('one that ends its block without a semicolon is there, too', () => {
    expect(withTokens(':root { --ui-a: hotpink }', ':root { --ui-a: red; --ui-b: var(--ui-a) }', ['--ui-b'])).toEqual({ css: ':root { --ui-a: hotpink }\n\n/* Added with a later copy from govengers/ui. */\n:root {\n  --ui-b: var(--ui-a);\n}\n', added: ['--ui-b'] })
  })

  test('the collection itself lacks nothing', () => {
    expect(withTokens(tokens, tokens, tokens.match(/--ui-[\w-]+/g)!).added).toEqual([])
    const less = tokens.replace(/^ {2}--ui-control-h:.*\n/gm, '').replace(/^ {4}--ui-control-h:.*\n/gm, '')
    expect(withTokens(less, tokens, ['--ui-control-h']).added).toContain('--ui-control-h')
  })
})

describe('texts', () => {
  test('missing texts join each language once, quotes and all', () => {
    const less = messages.replace(/^ {6}close: .*\n/gm, '')
    const { ts, added } = withTexts(less, { 'ui.close': { en: 'Close', de: 'Schließen' }, 'ui.cancel': { en: 'x', de: 'x' }, 'ui.odd': { en: "it's", de: 'a\\b' } })
    expect(added).toEqual(['ui.close', 'ui.odd'])
    expect(ts.match(/^ {6}close: 'Close',$/gm)).toHaveLength(1)
    expect(ts.match(/^ {6}close: 'Schließen',$/gm)).toHaveLength(1)
    expect(ts).toContain("odd: 'it\\'s',")
    expect(() => new Bun.Transpiler({ loader: 'ts' }).transformSync(ts)).not.toThrow()
    expect(withTexts(ts, { 'ui.odd': { en: 'y', de: 'y' } }).added).toEqual([])
  })
  test('in the hand of the project: no comma behind the last one, tabs, quoted names, the lines of Windows', () => {
    const texts = { 'ui.close': { en: 'Close', de: 'Zu' }, 'ui.ok': { en: 'x', de: 'x' } }
    const read = (ts: string): unknown => new Function(`return ${new Bun.Transpiler({ loader: 'ts' }).transformSync(ts.replace('export const messages = ', 'globalThis.read = '))}; return globalThis.read`)
    for (const last of ['ok: "OK"', "ok: 'OK' // as on the button", "ok: 'OK' // it's ok", "ok: 'OK' /* it's `ok`, */", "ok: 'It\\'s, // ok'", "'ok': 'a // b'", 'ok: `OK`,']) for (const [unit, line] of [['  ', '\n'], ['\t', '\n'], ['    ', '\r\n']] as const) {
      const project = ['export const messages = {', `${unit}en: {`, `${unit}${unit}ui: {`, `${unit.repeat(3)}${last}`, `${unit}${unit}}`, `${unit}}`, '}', ''].join(line)
      const { ts, added, unplaced } = withTexts(project, texts)
      expect([added, unplaced]).toEqual([['ui.close'], false])
      expect(read(ts)).toBeFunction()
      expect(ts.split(line)[4]).toMatch(/^\s+close: 'Close',$/)
    }
  })
  test('a file with no place for them says so', () => {
    expect(withTexts('export default defineMessages()\n', { 'ui.close': { en: 'Close', de: 'Zu' } })).toEqual({ ts: 'export default defineMessages()\n', added: [], unplaced: true })
  })
})

describe('index', () => {
  const row = { name: 'Button', tier: 'primitive', commit: 'abc', words: 'submit' }
  test('new, updated, and with a line of the project\'s own', () => {
    const first = withIndex('', [row])
    expect(first).toContain('| Button | primitive | abc | submit |')
    const mine = `${first}| Seatmap | block | own | seats |\n`
    const next = withIndex(mine, [{ ...row, commit: 'def' }, { ...row, name: 'Badge' }])
    expect(next.match(/\| Button \|/g)).toHaveLength(1)
    expect(next.indexOf('| Seatmap |')).toBeLessThan(next.indexOf('| Badge |'))
    expect(next).toContain('| Button | primitive | def |')
    expect(withIndex(`${mine}\n## Notes\n\nThe seat map is Ida's.\n`, [row])).toEndWith('| Seatmap | block | own | seats |\n| Button | primitive | abc | submit |\n\n## Notes\n\nThe seat map is Ida\'s.\n')
  })

  test('an index of the project without this table keeps every word, and other tables are left alone', () => {
    const mine = '# Our own index\n\nSee also notes.md\n\n| Team | Room |\n|------|------|\n| Sales | 4.12 |\n'
    const next = withIndex(mine, [row])
    expect(next).toStartWith(mine)
    expect(next).toContain('| Button | primitive | abc | submit |')
    expect(next.match(/\| Sales \|/g)).toHaveLength(1)
    expect(withIndex(next, [row])).toBe(next)
  })
  test('a line written without spaces, with a tier missing, or twice for one name: none of them is lost', () => {
    const mine = `${withIndex('', [row])}|Mine|block|own|things|\n| Other |\n| Twice | block | own | a |\n| Twice | block | own | b |\n`
    const next = withIndex(mine, [{ ...row, name: 'Badge' }])
    for (const line of ['|Mine|block|own|things|', '| Other |', '| Twice | block | own | a |', '| Twice | block | own | b |', '| Badge | primitive | abc | submit |']) expect(next.split('\n')).toContain(line)
  })
  test('what somebody wrote around the table stays, and a file without one gets it at its end', () => {
    const mine = '# Our pieces\n\nAsk Ada first.\n'
    const first = withIndex(mine, [row])
    expect(first).toStartWith(mine)
    expect(first).toEndWith('| Button | primitive | abc | submit |\n')
    const more = `${first}\n## Not here\n\n| Piece | Why |\n|---|---|\n| Carousel | nobody turns it |\n`
    const next = withIndex(more, [{ ...row, name: 'Badge' }])
    expect(next).toStartWith(mine)
    expect(next).toEndWith('| Button | primitive | abc | submit |\n\n## Not here\n\n| Piece | Why |\n|---|---|\n| Carousel | nobody turns it |\n')
    expect(next.match(/^\| Name \|/gm)).toHaveLength(1)
  })
})
