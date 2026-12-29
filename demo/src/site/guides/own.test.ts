import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readTokens } from '../../../../scripts/contrast-core'
import { hexToOklch, hueDistance } from '../../../../scripts/brand/oklch'
import { block, hexOf, leadingOf, nearest, ownTokens, ratioText, readable, settled, typedColour, verdict } from './own'

const ui = join(import.meta.dir, '..', '..', '..', '..', 'ui')
const defaults = readFileSync(join(ui, 'tokens.css'), 'utf8')
const looks = readdirSync(join(ui, 'presets')).map((file) => ({ look: file.replace('.css', ''), css: `${defaults}\n${readFileSync(join(ui, 'presets', file), 'utf8')}` }))
const colours = ['#0f766e', '#b3261e', '#7c3aed', '#0057b8', '#e4572e', '#f2c200', '#1f6f3d', '#c2185b', '#5b6b7a', '#111827']

describe('make it yours', () => {
  test('nothing chosen is no block', () => {
    for (const { css } of looks) {
      const tokens = readTokens(css)
      expect(block(ownTokens(tokens, { colour: hexOf(tokens, leadingOf(tokens), 'light') }))).toBe('')
    }
  })
  test('the picked colour stays exactly as it was picked in the light theme', () => {
    for (const { look, css } of looks) {
      const own = ownTokens(readTokens(css), { colour: '#e4572e' })
      expect([look, own.get(leadingOf(readTokens(css)))?.includes('#e4572e')]).toEqual([look, true])
    }
  })
  test('where the leading colour is on the Buttons, the links go along and what is chosen stays', () => {
    const { css } = looks.find(({ look }) => look === 'orchard')!
    const own = ownTokens(readTokens(css), { colour: '#0057b8' })
    const now = readTokens(`${css}\n${block(own)}`)
    expect(hueDistance(hexToOklch(hexOf(now, '--ui-link', 'light')).h, hexToOklch('#0057b8').h)).toBeLessThan(5)
    expect(own.has('--ui-accent')).toBe(false)
  })
  test('beside a black accent the colour of the Buttons leads: the yellow of signal, and a chosen row is a tint of it', () => {
    const { css } = looks.find(({ look }) => look === 'signal')!
    expect(hexOf(readTokens(css), leadingOf(readTokens(css)), 'light')).toBe('#ffcc00')
    const now = readTokens(`${css}\n${block(ownTokens(readTokens(css), { colour: '#0057b8' }))}`)
    expect([hexOf(now, '--ui-nav-current', 'light'), hexOf(now, '--ui-accent', 'light')]).toEqual(['#0057b8', '#141414'])
    for (const scheme of ['light', 'dark'] as const) expect(hueDistance(hexToOklch(hexOf(now, '--ui-selected', scheme)).h, hexToOklch('#0057b8').h), scheme).toBeLessThan(5)
  })
  test('what is offered in place of a faint colour passes every pair itself', () => {
    // Ledger with #55aaaa: the first colour that can be read as a link was still too faint in a table.
    const { css } = looks.find(({ look }) => look === 'ledger')!
    const tokens = readTokens(css)
    const passes = (colour: string): boolean => verdict(`${css}\n${block(ownTokens(tokens, { colour }))}`).failing.length === 0
    const offered = nearest(readable(tokens, '#55aaaa'), passes)!
    expect(passes(offered)).toBe(true)
    expect(hueDistance(hexToOklch(offered).h, hexToOklch('#55aaaa').h)).toBeLessThan(12)
    expect(nearest('#55aaaa', () => false)).toBeUndefined()
  })
  test('a ratio that fails never reads as the one it needs', () => {
    expect([ratioText(4.46, 4.5), ratioText(4.499, 4.5), ratioText(3.21, 4.5), ratioText(4.52, 4.5)]).toEqual(['4.46', '4.49', '3.2', '4.5'])
  })
  test('a colour made readable passes every pair of every look, in both themes', () => {
    const failed = looks.flatMap(({ look, css }) => colours.flatMap((colour) => {
      const tokens = readTokens(css)
      const own = block(ownTokens(tokens, { colour: readable(tokens, colour) }))
      return verdict(`${css}\n${own}`).failing.map(({ fg, bg, scheme, ratio, min, max }) => `${look} ${colour} ${scheme} ${fg} on ${bg} ${ratio.toFixed(2)} (${min}${max ? ` to ${max}` : ''})`)
    }))
    expect(failed).toEqual([])
  })
  test('the letters of another look are named, whatever its heading face stands for there', () => {
    const ledger = readTokens(looks.find(({ look }) => look === 'ledger')!.css)
    for (const { look, css } of looks) {
      const tokens = readTokens(css)
      const face = ownTokens(ledger, { face: look }, tokens).get('--ui-font-display')!
      expect([look, face.startsWith('var('), face]).toEqual([look, false, settled(tokens, '--ui-font-display')])
    }
  })
  test('six digits count while somebody types, three only when the field is left', () => {
    const typed = [...'#e0b000'].map((_, index, all) => typedColour(all.slice(0, index + 1).join(''), false))
    expect(typed).toEqual([undefined, undefined, undefined, undefined, undefined, undefined, '#e0b000'])
    expect([typedColour('e0b', true), typedColour(' #0F766E ', false), typedColour('teal', true)]).toEqual(['#ee00bb', '#0f766e', undefined])
  })
  test('a colour too faint for text is named, not repaired behind the back', () => {
    const { css } = looks.find(({ look }) => look === 'neutral')!
    const { failing } = verdict(`${css}\n${block(ownTokens(readTokens(css), { colour: '#f2c200' }))}`)
    expect(failing.map(({ fg, bg, scheme }) => [fg, bg, scheme])).toContainEqual(['--ui-accent', '--ui-bg', 'light'])
  })
})
