// The thumb of a Switch on its ground, on and off, at rest, under the pointer and pressed, and its line
// on the surface: measured in every look, because the colours are mixed here and are no tokens.
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { contrast, readTokens, resolve } from '../../scripts/contrast-core'

const ui = join(import.meta.dir, '..')
const read = (...path: string[]): string => readFileSync(join(ui, ...path), 'utf8')
const source = read('Switch', 'Switch.vue')
const states = { off: /^\.ui-switch__track \{([^}]+)\}/m, on: /\[aria-checked="true"\] > \.ui-switch__track \{([^}]+)\}/ }

for (const look of readdirSync(join(ui, 'presets')).filter(file => file.endsWith('.css'))) for (const [state, block] of Object.entries(states)) {
  test(`${look}, ${state}: the thumb is seen on its ground, and the line on the surface`, () => {
    const tokens = new Map([...readTokens(read('tokens.css')), ...readTokens(read('presets', look))])
    const drawn = block.exec(source)![1]!
    for (const name of ['ground', 'ground-over', 'ground-down', 'line', 'line-over', 'mark', 'mark-down']) tokens.set(`--ui-${name}`, new RegExp(`--_${name}: ([^;]+);`).exec(drawn)![1]!.replaceAll('--_', '--ui-'))
    for (const scheme of ['light', 'dark'] as const) {
      const of = (name: string) => resolve(tokens, name, scheme)
      for (const [mark, ground] of [['mark', 'ground'], ['mark', 'ground-over'], ['mark-down', 'ground-down'], ['line', 'surface']]) expect(contrast(of(`--ui-${mark}`), of(`--ui-${ground}`)), `${mark} on ${ground}, ${scheme}`).toBeGreaterThanOrEqual(3)
    }
  })
}
