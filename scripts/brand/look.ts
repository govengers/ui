// Which shipped look is closest to a brand: by shape, dark parts, ground and the kind of its heading
// face. Colour hue does not count, because the blend replaces it.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { looks } from '../../demo/src/looks'
import { readTokens, resolve } from '../contrast-core'
import type { Brand, Face } from './brand'
import { hexToOklch, toHex } from './oklch'

export interface Match { preset: string; score: number; reasons: string[] }

const category = (stack: string): Face['category'] =>
  /rounded/i.test(stack) ? 'rounded' : /condensed|narrow/i.test(stack) ? 'condensed' : /mono/i.test(stack) ? 'mono' : /(?<!sans-)serif\s*$/.test(stack) ? 'serif' : 'sans'

/** The looks, closest first; each with what speaks for and against it. */
export function closest(brand: Brand, root: string): Match[] {
  const tokensCss = readFileSync(join(root, 'ui', 'tokens.css'), 'utf8')
  return looks.map(({ preset }) => {
    const tokens = readTokens(`${tokensCss}\n${readFileSync(join(root, 'ui', 'presets', `${preset}.css`), 'utf8')}`)
    const raw = (name: string): string => { const value = tokens.get(name)!; const reference = /^var\((--[\w-]+)\)$/.exec(value); return reference ? raw(reference[1]!) : value }
    const lightness = (name: string): number => hexToOklch(toHex(resolve(tokens, name, 'light'))).l
    const { shape = {}, type, colours } = brand
    const reasons: string[] = []
    let score = 0
    const judge = (known: boolean, cost: number, good: string, bad: string): void => {
      if (!known) return
      score += cost
      if (cost < 0.25) reasons.push(`+ ${good}`)
      else if (cost >= 0.6) reasons.push(`- ${bad}`)
    }
    const radius = (name: string): number => Math.min(parseFloat(raw(name)), 32)
    judge(shape.card !== undefined, Math.min(Math.abs(radius('--ui-radius-card') - Math.min(shape.card ?? 0, 32)) / 14, 1.5), 'card corners', 'card corners differ')
    judge(shape.button !== undefined, Math.min(Math.abs(radius('--ui-radius-button') - Math.min(shape.button ?? 0, 32)) / 14, 1.5), 'button shape', 'button shape differs')
    judge(shape.line !== undefined, shape.line === parseFloat(raw('--ui-border-width')) ? 0 : 1, 'line width', 'line width differs')
    const darkHeader = colours.nav !== undefined && hexToOklch(colours.nav).l < 0.5
    judge(true, darkHeader === (lightness('--ui-nav') < 0.45) ? 0 : 0.7, darkHeader ? 'dark navigation' : 'light navigation', darkHeader ? 'its navigation is light, the brand\'s is dark' : 'its navigation is dark, the brand\'s is light')
    const face = type?.display?.category
    judge(face !== undefined, face === category(raw('--ui-font-display')) ? 0 : 1, `${face} headings`, `headings are not ${face}`)
    // A tinted ground belongs to brands that have one.
    const tinted = hexToOklch(toHex(resolve(tokens, '--ui-bg', 'light'))).c > 0.008
    judge(true, tinted === (colours.ground !== undefined && hexToOklch(colours.ground).c > 0.008) ? 0 : 0.4, 'page ground', 'page ground differs')
    return { preset, score: Math.round(score * 100) / 100, reasons }
  }).sort((a, b) => a.score - b.score)
}
