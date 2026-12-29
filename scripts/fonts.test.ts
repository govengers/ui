// The letters of the looks: ui/fonts/<look>.css and its files against the presets that name them.
import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { looks } from '../demo/src/looks'
import { readTokens } from './contrast-core'
import { facesOf, fontFiles } from './fonts'

const ui = join(import.meta.dir, '..', 'ui')
const read = (...path: string[]): string => readFileSync(join(ui, ...path), 'utf8')
const names = looks.map(look => look.preset)

const faces = (css: string) => facesOf(css).map(face => ({ ...face, file: face.files[0], range: /unicode-range: ([^;]+);/.exec(face.rule)?.[1] }))
/** The signs a face is for, as numbers: U+30-39 and U+0030-0039 say the same. */
const signs = (range: string): Set<number> => new Set(range.split(',').flatMap(part => {
  const [from, to] = part.trim().replace(/^U\+/i, '').split('-').map(code => parseInt(code, 16))
  return Array.from({ length: (to ?? from!) - from! + 1 }, (_, step) => from! + step)
}))
/** The families a font token lists, references to other tokens followed. */
function stack(tokens: Map<string, string>, name: string): string[] {
  return tokens.get(name)!.split(',').flatMap(family => {
    const reference = /^var\((--[\w-]+)\)$/.exec(family.trim())
    return reference ? stack(tokens, reference[1]!) : family.trim().replaceAll('"', '')
  })
}

describe('fonts', () => {
  test('a file is found however it is quoted, and one in a comment is none', () => {
    const css = `/* url("./old/a.woff2") */\n@font-face { font-family: 'A'; src: url('./a/a.woff2') format('woff2'), url(a/b.woff2); }\n@font-face{font-family:B;src:url("./a/a.woff2")}\n@font-face { font-family: "C"; src: local("Arial"); }`
    expect(facesOf(css).map(({ family, files }) => [family, ...files])).toEqual([['A', 'a/a.woff2', 'a/b.woff2'], ['B', 'a/a.woff2'], ['C']])
    expect(fontFiles(css)).toEqual(['a/a.woff2', 'a/b.woff2'])
  })

  test('ledger writes no figure in Epunda Sans, whose nought is its capital O', () => {
    const lent = faces(read('fonts', 'ledger.css')).filter(face => face.family === 'Epunda Sans' && face.range === 'U+30-39, U+20AC')
    expect(lent.map(face => face.file)).toEqual(['ancizar-serif/ancizar-serif-latin-wght-normal.woff2'])
  })

  test('every look has a file of faces, and every family lies there with its licence and is used', () => {
    const entries = readdirSync(join(ui, 'fonts'), { withFileTypes: true })
    expect(entries.filter(entry => entry.isFile()).map(entry => entry.name).sort()).toEqual(names.map(name => `${name}.css`).sort())
    const used = new Set(names.flatMap(name => faces(read('fonts', `${name}.css`))).map(face => face.file?.split('/')[0]).filter(Boolean))
    const kept = entries.filter(entry => entry.isDirectory()).map(entry => entry.name)
    expect(kept.sort()).toEqual([...used].sort() as string[])
    for (const family of kept) expect(read('fonts', family, 'OFL.txt'), family).toContain('SIL OPEN FONT LICENSE Version 1.1')
  })

  describe.each(names)('%s', name => {
    const css = read('fonts', `${name}.css`)
    const declared = faces(css)
    const tokens = readTokens(`${read('tokens.css')}\n${read('presets', `${name}.css`)}`)

    test('the preset names only faces that are declared, and the declared ones are all named', () => {
      const stacks = ['--ui-font-sans', '--ui-font-display', '--ui-font-mono', '--ui-font-figures'].map(token => stack(tokens, token))
      const families = [...new Set(declared.map(face => face.family))]
      for (const list of stacks) expect(families).toContain(list[0]!)
      for (const family of families) expect(stacks.some(list => list.includes(family)), family).toBe(true)
      for (const list of stacks) expect(list.at(-1)).toMatch(/^(sans-serif|serif|monospace)$/)
    })

    test('the files are there, show the fallback at once, and the Latin one comes last', () => {
      expect(declared.length).toBe(css.match(/@font-face\b/g)!.length)
      for (const face of declared) {
        expect(face.files.length > 0 || /\bsrc:\s*local\(/.test(face.rule), face.rule).toBe(true)
        for (const file of face.files) expect(existsSync(join(ui, 'fonts', file)), file).toBe(true)
        if (face.file) expect(face.rule).toContain('font-display: swap')
      }
      // Both hold the space: the later rule wins it, and the other file waits for a letter only it has.
      for (const family of new Set(declared.filter(face => face.file).map(face => face.family))) {
        const files = declared.filter(face => face.family === family)
        // Numerals alone, taken out of the file of another family: nothing more is loaded, and that family holds the space.
        if (files.length === 1 && files[0]!.range === 'U+30-39') { expect(declared.some(face => face.family !== family && face.file === files[0]!.file), family).toBe(true); continue }
        // One of them may leave its figures to another face, which stands before it.
        expect(files.at(-1)!.range, family).toMatch(/U\+20-(7E|2F, U\+3A-7E)/)
        for (const face of files.slice(0, -1)) expect(face.range, face.file).not.toMatch(/U\+20-7E/)
      }
    })

    test('no sign of a family has two faces, but for the space and what both files hold', () => {
      // Numerals lent by another file: whatever stands behind them would win them back, however its range is written.
      for (const face of declared.filter(({ range }) => range !== undefined && signs(range).has(0x30) && !signs(range).has(0x41))) for (const other of declared) {
        if (other !== face && other.family === face.family && other.range) expect([...signs(face.range!)].filter(sign => signs(other.range!).has(sign)), other.file).toEqual([])
      }
    })

    test('the table in patterns/choosing-a-look.md says the same', () => {
      const row = new RegExp(`^\\| \`${name}\` \\| ([^|]+) \\|([^|]*)\\| ([^|]+) \\|$`, 'm').exec(readFileSync(join(ui, '..', 'patterns', 'choosing-a-look.md'), 'utf8'))!
      const [text, display, mono] = ['--ui-font-sans', '--ui-font-display', '--ui-font-mono'].map(token => stack(tokens, token)[0]!)
      expect([row[1]!.trim(), row[2]!.trim() || text, row[3]!.split(',')[0]!.trim()]).toEqual([text!, display!, mono!])
    })
  })
})
