// Derives a project's look from a brand sheet: `bun scripts/brand/derive.ts brands/<name>/brand.json
// [--look=<preset>] [--blend=accent|balanced|brand]`. Writes preset.css, look.json and DESIGN.md next
// to it. brands/ is not committed: it holds other people's brands (D82, D127).
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { looks, type Look } from '../../demo/src/looks'
import { contrast, pairs, readTokens, resolve } from '../contrast'
import { parseBrand } from './brand'
import { designMd } from './contract'
import { closest } from './look'
import { blends, derive, presetCss, type Blend } from './preset'

const root = join(import.meta.dir, '..', '..')
const read = (...path: string[]): string => readFileSync(join(root, ...path), 'utf8')

export function run(sheet: string, options: { look?: string | undefined; blend?: Blend | undefined; date?: string | undefined } = {}) {
  const brand = parseBrand(sheet)
  if (looks.some(look => look.preset === brand.name)) throw new Error(`"${brand.name}" is a shipped preset; give the brand its own name`)
  const matches = closest(brand, root)
  const match = options.look === undefined ? matches[0]! : { ...matches.find(each => each.preset === options.look)!, reasons: [] }
  const look = looks.find(each => each.preset === match.preset)
  if (!look) throw new Error(`no look "${options.look}"; there are ${looks.map(each => each.preset).join(', ')}`)
  const blend = options.blend ?? 'balanced'
  const tokensCss = read('ui', 'tokens.css')
  const derived = derive(brand, tokensCss, read('ui', 'presets', `${look.preset}.css`), blend)
  const css = presetCss(brand, look.preset, blend, derived)

  // The gate of the shipped presets, on the file as written.
  const tokens = readTokens(`${tokensCss}\n${css}`)
  const failing = (['light', 'dark'] as const).flatMap(scheme => pairs.filter(pair => contrast(resolve(tokens, pair.fg, scheme), resolve(tokens, pair.bg, scheme)) < pair.min).map(pair => `${scheme} ${pair.fg} on ${pair.bg}`))
  if (failing.length > 0) throw new Error(`pairs under their minimum:\n${failing.join('\n')}`)

  const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout?.trim() || 'unknown'
  const date = options.date ?? new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const own: Look = { ...look, preset: brand.name, suits: `Derived from the brand, on the structure of ${look.preset}.` }
  return { brand, look, own, matches, blend, derived, css, design: designMd({ brand, look, match, blend, derived, template: read('templates', 'project', 'DESIGN.md'), date, commit }) }
}

if (import.meta.main) {
  const file = process.argv[2]
  const flag = (name: string): string | undefined => process.argv.find(argument => argument.startsWith(`--${name}=`))?.slice(name.length + 3)
  const blend = flag('blend')
  if (!file || file.startsWith('--') || (blend !== undefined && !blends.includes(blend as Blend))) {
    console.error(`usage: bun scripts/brand/derive.ts brands/<name>/brand.json [--look=${looks.map(look => look.preset).join('|')}] [--blend=${blends.join('|')}]`)
    process.exit(2)
  }
  try {
    const result = run(readFileSync(file, 'utf8'), { look: flag('look'), blend: blend as Blend | undefined })
    const out = dirname(file)
    writeFileSync(join(out, 'preset.css'), result.css)
    writeFileSync(join(out, 'look.json'), `${JSON.stringify(result.own, null, 2)}\n`)
    writeFileSync(join(out, 'DESIGN.md'), result.design)
    console.log(`look: ${result.look.preset} (${flag('look') ? 'chosen by hand' : 'closest'}), blend: ${result.blend}, ${pairs.length * 2}/${pairs.length * 2} pairs pass`)
    for (const { preset, score, reasons } of result.matches.slice(0, 3)) console.log(`  ${preset.padEnd(8)} ${score.toFixed(2)}  ${reasons.join(', ')}`)
    for (const note of result.derived.notes) console.log(`note: ${note}`)
    console.log(`wrote ${out}/preset.css, look.json, DESIGN.md; look at it: just demo, then /looks`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
