import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { looks } from '../../demo/src/looks'
import { readTokens } from '../contrast-core'
import { problems, type Brand } from './brand'
import { run } from './derive'
import { candidates, draft, face, type Seen } from './measure'
import { distance, hexToOklch, hueDistance, oklchToHex, rgbToOklch } from './oklch'
import { blends, standOff } from './preset'

const sheet = (colours: Brand['colours'], more: Partial<Brand> = {}): string => JSON.stringify({ name: 'test-brand', sources: ['test'], colours, ...more })
const preset = (look: string): string => readFileSync(join(import.meta.dir, '..', '..', 'ui', 'presets', `${look}.css`), 'utf8')
/** Colours that break naive derivations: faint, dark, grey, neon, red. */
const awkward: Record<string, Brand['colours']> = {
  red: { primary: '#e30613' }, yellow: { primary: '#ffed00', ink: '#1a1a1a' }, black: { primary: '#000000' }, blackAndGold: { primary: '#111111', secondary: '#c5a253' },
  white: { primary: '#ffffff', secondary: '#0066b3' }, grey: { primary: '#8c8c8c' }, neon: { primary: '#39ff14', nav: '#000000' }, pastel: { primary: '#f7c6d9', ground: '#fff9fb' },
  navy: { primary: '#001e50', secondary: '#00b0f0' }, orange: { primary: '#f07d00', nav: '#00525e', ink: '#12303a', ground: '#eef4f4' }, green: { primary: '#00963f' }, violet: { primary: '#5b21b6', secondary: '#f59e0b' },
  teal: { primary: '#00a3a1' }, twoReds: { primary: '#c8102e', secondary: '#7a0019', ink: '#2b0a10' },
}
const light = (css: string, token: string): string => new RegExp(`${token}: light-dark\\((#\\w{6})`).exec(css)![1]!

describe('brand derivation', () => {
  test('hex to OKLCH and back is the same colour', () => {
    for (const hex of ['#000000', '#ffffff', '#e30613', '#39ff14', '#8c8c8c', '#001e50']) expect(oklchToHex(hexToOklch(hex))).toBe(hex)
    // A mix of red that is nearly black is still red.
    expect(Math.abs(rgbToOklch([0.255, 0, 0]).h - hexToOklch('#ff0000').h)).toBeLessThan(0.1)
  })

  // run() throws when one pair misses its minimum. 24 looks are worked out for each brand: slow where much else runs.
  test.each(Object.entries(awkward))('%s passes every pair on every look in every blend', (_, colours) => {
    for (const look of looks) for (const blend of blends) expect(() => run(sheet(colours), { look: look.preset, blend }), `${look.preset} ${blend}`).not.toThrow()
  }, 60_000)

  test('the primary Button keeps the brand colour exactly, with readable text', () => {
    const { css } = run(sheet(awkward['orange']!))
    expect(light(css, '--ui-primary')).toBe('#f07d00')
    expect(light(css, '--ui-on-primary')).not.toBe('#ffffff')
    expect(run(sheet(awkward['navy']!)).css).toContain('--ui-primary: light-dark(#001e50')
  })
  test('a faint brand colour is darkened for links and the note says so', () => {
    const { css, derived } = run(sheet(awkward['yellow']!))
    expect(hexToOklch(light(css, '--ui-accent')).l).toBeLessThan(0.6)
    expect(derived.notes.join(' ')).toContain('too faint for text')
  })
  test('links take the second brand colour when only that one is readable', () => {
    const { css, derived } = run(sheet({ ...awkward['orange']!, secondary: '#00525e' }))
    expect(light(css, '--ui-accent')).toBe('#00525e')
    expect(light(css, '--ui-primary')).toBe('#f07d00')
    expect(derived.notes.join(' ')).toContain('use the secondary #00525e')
  })
  test('a red brand does not make every Button a Delete, unless a human says so', () => {
    const { css, derived } = run(sheet(awkward['red']!))
    expect(light(css, '--ui-primary')).not.toBe('#e30613')
    expect(derived.notes.join(' ')).toContain('look like Delete')
    expect(light(run(sheet(awkward['red']!, { redPrimary: true })).css, '--ui-primary')).toBe('#e30613')
  })
  test('a red brand gets grey grounds, not pink ones', () => {
    for (const look of looks) for (const token of ['--ui-bg', '--ui-surface', '--ui-chrome']) expect(hexToOklch(light(run(sheet(awkward['red']!), { look: look.preset }).css, token)).c, `${look.preset} ${token}`).toBeLessThan(0.015)
  })
  test('in progress is never red, amber or green, and never the colour of what is chosen', () => {
    for (const look of looks) for (const [name, awkwardBrand] of Object.entries(awkward)) {
      const { css } = run(sheet(awkwardBrand), { look: look.preset })
      const [info, accent] = [hexToOklch(light(css, '--ui-info')), hexToOklch(light(css, '--ui-accent'))]
      expect(info.h, `${look.preset} ${name}`).toBeGreaterThan(200)
      expect(info.h, `${look.preset} ${name}`).toBeLessThan(290)
      if (accent.c >= 0.04) expect(hueDistance(info.h, accent.h), `${look.preset} ${name}`).toBeGreaterThan(20)
    }
  })
  test('the structure of the look comes along: tables and page headers, never its colours', () => {
    const { css } = run(sheet(awkward['orange']!), { look: 'signal' })
    expect(css).toContain('--ui-table-row-min: 3.25rem')
    expect(css).toContain('--ui-table-head: var(--ui-chrome)')
    expect(css).toContain('--ui-tab-ground: var(--ui-chrome)')
    expect(css).not.toContain('#ffcc00')
  })
  test('so does all the rest of its drawing, whatever the look: Buttons, the panel of the sign-in, the letters under a title', () => {
    for (const look of looks) {
      const drawn = [...readTokens(preset(look.preset))].filter(([, value]) => !value.replace(/url\("[^"]*"\)/g, '').includes('#')).map(([name]) => name)
      const { css } = run(sheet(awkward['teal']!), { look: look.preset })
      expect(drawn.filter(name => !css.includes(`  ${name}: `)), look.preset).toEqual([])
    }
  })
  test('a white plate at the current area stays white, and the navigation has the ground of the page where the look gives it that', () => {
    const { css } = run(sheet({ ...awkward['teal']!, ground: '#eef4f4' }), { look: 'soft' })
    expect(light(css, '--ui-nav-current')).toBe('#ffffff')
    expect(light(css, '--ui-nav')).toBe(light(css, '--ui-bg'))
    expect(css).toContain('--ui-nav-line: transparent')
  })
  test('a look that writes in the accent keeps doing so in the brand\'s colour: what is typed, and where one stands', () => {
    const { css, design } = run(sheet(awkward['teal']!), { look: 'neutral' })
    expect(css).toContain('--ui-nav-current: transparent')
    expect(css).toMatch(/--ui-field-ink: light-dark\(#/)
    // As the links; this brand's are too pale for a chosen row, so it is worked out.
    expect(css).toMatch(/--ui-button-word: light-dark\(#/)
    expect(css).toContain('--ui-avatar-tint: 0%')
    expect(design).toContain('| Current page | `--ui-on-nav-current` |')
  })
  test('blends differ: accent leaves the look\'s shape and faces, brand takes the sheet\'s', () => {
    const more: Partial<Brand> = { type: { display: { family: 'Barlow Condensed', category: 'condensed', weight: 700 } }, shape: { button: 999, control: 4, card: 24 } }
    const css = Object.fromEntries(blends.map(blend => [blend, run(sheet(awkward['teal']!, more), { look: 'neutral', blend }).css]))
    expect(css['accent']).toContain('--ui-radius-card: 8px')
    expect(css['accent']).not.toContain('Barlow')
    // The small corners too: neutral's 3px is not what its controls would give.
    expect(css['accent']).toContain('--ui-radius-sm: 3px')
    expect(css['balanced']).toContain('--ui-radius-card: 16px')
    expect(css['brand']).toContain('--ui-radius-card: 24px')
    expect(css['brand']).toContain('--ui-radius-button: var(--ui-radius-pill)')
    expect(css['brand']).toContain('--ui-font-display: "Barlow Condensed"')
  })
  test('a shape past what the pieces can carry is held back, and the notes say so', () => {
    const wide: Partial<Brand> = { type: { display: { family: 'Nunito', category: 'rounded', weight: 900 } }, shape: { control: 999, card: 50 } }
    const { css, derived } = run(sheet(awkward['teal']!, wide), { look: 'neutral', blend: 'brand' })
    expect(css).toContain('--ui-radius-control: 20px')
    expect(css).toContain('--ui-radius-card: 28px')
    expect(css).toContain('--ui-weight-display: 800')
    for (const part of ['stop at 20px', 'stop at 28px', 'Headings weigh 800, not 900']) expect(derived.notes.join(' ')).toContain(part)
  })
  test('the plan names the ground a logo stands on, as the frame of that look has it', () => {
    const plan = (look: string): string => /^4\. \[ \] Logo.*$/m.exec(run(sheet({ ...awkward['teal']!, ground: '#eef4f4' }), { look }).design)![0]
    const nav = light(run(sheet({ ...awkward['teal']!, ground: '#eef4f4' }), { look: 'paper' }).css, '--ui-nav')
    expect(plan('paper')).toContain(`slot, on ${nav} in light (the variant for a light ground)`)
    expect(plan('slate')).toMatch(/slot, on #\w{6} in light \(the variant for a dark ground\)/)
  })
  test('the closest look follows shape and type, not hue', () => {
    expect(run(sheet({ primary: '#0050aa' }, { type: { display: { family: 'Tiempos', category: 'serif' } }, shape: { button: 0, card: 0 } })).look.preset).toBe('ledger')
    expect(run(sheet({ primary: '#0050aa', ground: '#fdf4f7' }, { type: { display: { family: 'Nunito', category: 'rounded' } }, shape: { button: 999, card: 28 } })).look.preset).toBe('orchard')
  })
  test('DESIGN.md carries the decisions, the template\'s rules and the plan', () => {
    const { design } = run(sheet(awkward['red']!, { words: ['direct', 'warm', 'quick'] }), { date: '28.12.2026' })
    for (const part of ['direct, warm, quick', '## Rules', 'One primary action per page', '## Implementation plan', 'look like Delete', 'src/ui/presets/test-brand.css', '| 28.12.2026 |']) expect(design).toContain(part)
    expect(design).not.toContain('undefined')
  })
  test('a sheet that cannot work is refused with every reason; a shipped name too', () => {
    expect(problems({ name: 'Bad Name', colours: { primary: 'orange', extra: '#000000' } })).toHaveLength(4)
    expect(problems({ name: 'a', sources: ['x'], colours: { primary: '#000000' }, type: { body: { family: 'x"; } body { color: red', category: 'sans' } } })).toHaveLength(1)
    expect(() => run(JSON.stringify({ name: 'slate', sources: ['x'], colours: { primary: '#000000' } }))).toThrow('shipped preset')
  })
  test('standOff keeps the hue and gives up when no lightness fits', () => {
    const fixed = standOff('#ffed00', ['#ffffff'], 4.5, 'light')!
    expect(Math.abs(hexToOklch(fixed).h - hexToOklch('#ffed00').h)).toBeLessThan(4)
    expect(standOff('#808080', ['#000000', '#ffffff'], 7, 'light')).toBeUndefined()
  })
})

describe('reading a page', () => {
  const seen: Seen = {
    grounds: [{ hex: '#ffffff', area: 900 }, { hex: '#eef4f4', area: 200 }], texts: [{ hex: '#12303a', size: 500 }], links: ['#00525e'], marks: ['#f07d00'], headers: ['#00525e'],
    buttons: [{ hex: '#f07d00', text: '#ffffff', radius: 26, height: 52, label: 'Go' }, { hex: '#f17e02', text: '#ffffff', radius: 9999, height: 48, label: 'Go' }],
    headings: [{ stack: '"Barlow Condensed", sans-serif', weight: 700, size: 72 }], bodies: [{ stack: 'Arial, sans-serif', size: 900 }], controls: [4], cards: [{ radius: 6, shadow: false, line: 1 }], variables: { '--brand-petrol': '#00525e' },
  }
  test('near colours count as one; Buttons, logo and variables outweigh area', () => {
    expect(candidates(seen).map(each => each.hex)).toEqual(['#f07d00', '#00525e'])
  })
  test('the draft finds roles, a pill by its height and no face in a system stack', () => {
    expect(draft('x', 'y', seen)).toMatchObject({ colours: { primary: '#f07d00', secondary: '#00525e', nav: '#00525e', ink: '#12303a' }, type: { display: { family: 'Barlow Condensed', category: 'condensed' } }, shape: { button: 999, control: 4, card: 6, shadow: 'none', line: 1 } })
    expect(draft('x', 'y', seen).type?.body).toBeUndefined()
    expect(face('"Source Serif 4", Georgia, serif')?.category).toBe('serif')
    expect(face('"Open Sans", sans-serif')?.category).toBe('sans')
  })
  test('an empty page still gives a usable sheet', () => {
    const empty: Seen = { grounds: [], texts: [], buttons: [], links: [], marks: [], headers: [], headings: [], bodies: [], controls: [], cards: [], variables: {} }
    expect(problems(draft('x', 'y', empty))).toEqual([])
    expect(distance('#ffffff', '#ffffff')).toBe(0)
  })
})
