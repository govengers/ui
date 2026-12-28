// The thumb of a Switch that is on, on its ground at rest, under the pointer and pressed, and that
// ground on the surface: measured in every look, because the ground is mixed here and no token.
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { contrast, readTokens, resolve } from '../../scripts/contrast-core'

const ui = join(import.meta.dir, '..')
const read = (...path: string[]): string => readFileSync(join(ui, ...path), 'utf8')
const on = /\[aria-checked="true"\] > \.ui-switch__track \{([^}]+)\}/.exec(read('Switch', 'Switch.vue'))![1]!
const drawn = (name: string): string => new RegExp(`--_${name}: ([^;]+);`).exec(on)![1]!

for (const look of readdirSync(join(ui, 'presets')).filter(file => file.endsWith('.css'))) {
  test(`${look}: the thumb is seen on its ground, and the ground on the surface`, () => {
    const tokens = new Map([...readTokens(read('tokens.css')), ...readTokens(read('presets', look))])
    for (const name of ['ground', 'ground-over', 'ground-down', 'line', 'mark']) tokens.set(`--ui-${name}`, drawn(name))
    for (const scheme of ['light', 'dark'] as const) {
      const of = (name: string) => resolve(tokens, name, scheme)
      for (const ground of ['--ui-ground', '--ui-ground-over', '--ui-ground-down']) expect(contrast(of('--ui-mark'), of(ground))).toBeGreaterThanOrEqual(3)
      expect(contrast(of('--ui-line'), of('--ui-surface'))).toBeGreaterThanOrEqual(3)
    }
  })
}
