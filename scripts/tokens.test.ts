// The touch floor of D84 and the amplitude of motion, checked on the text of ui/tokens.css: the cascade
// for a fine and a coarse pointer in both densities, with max() evaluated at 1rem = 16px and, for the
// floors, where a person has set another size. No browser needed.
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
const css = readFileSync(join(root, 'ui', 'tokens.css'), 'utf8')

type Pointer = 'fine' | 'coarse'
type Density = 'comfortable' | 'compact'
interface Rule { selector: string; media: string | null; order: number; declarations: [string, string][] }

/** The rules of a stylesheet with the @media they sit in; nested blocks are walked by brace depth. */
function rules(source: string): Rule[] {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: Rule[] = []
  const preludes: string[] = []
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '{') {
      preludes.push(text.slice(start, index).trim())
      start = index + 1
    } else if (text[index] === '}') {
      const selector = preludes.pop()!
      const media = preludes.find(prelude => prelude.startsWith('@media'))?.slice(6).trim() ?? null
      const declarations = text.slice(start, index).split(';').map(part => /^\s*(--[\w-]+)\s*:\s*(.+?)\s*$/s.exec(part)).filter(match => match !== null).map(match => [match[1]!, match[2]!] as [string, string])
      if (!selector.startsWith('@')) out.push({ selector, media, order: out.length, declarations })
      start = index + 1
    }
  }
  return out
}

/** The custom properties on <html> for one pointer and density: specificity first, then source order. */
function cascade(pointer: Pointer, density: Density): Map<string, string> {
  const compact = ':root[data-density="compact"]'
  const applies = (rule: Rule) =>
    (rule.media === null || (rule.media === '(pointer: coarse)' && pointer === 'coarse')) &&
    (rule.selector === ':root' || (rule.selector === compact && density === 'compact'))
  const specificity = (rule: Rule) => (rule.selector === compact ? 1 : 0)
  const out = new Map<string, string>()
  for (const rule of rules(css).filter(applies).sort((a, b) => specificity(a) - specificity(b) || a.order - b.order)) {
    for (const [name, value] of rule.declarations) out.set(name, value)
  }
  return out
}

/** A length in px: px, rem, var() and max() of those. */
function px(value: string, tokens: Map<string, string>, rem = 16): number {
  const reference = /^var\((--[\w-]+)\)$/.exec(value)
  if (reference) {
    const resolved = tokens.get(reference[1]!)
    if (resolved === undefined) throw new Error(`${reference[1]}: not declared`)
    return px(resolved, tokens, rem)
  }
  const max = /^max\((.+)\)$/.exec(value)
  if (max) return Math.max(...max[1]!.split(/,(?![^(]*\))/).map(argument => px(argument.trim(), tokens, rem)))
  const length = /^(-?\d*\.?\d+)(px|rem)$/.exec(value)
  if (length) return Number(length[1]) * (length[2] === 'rem' ? rem : 1)
  throw new Error(`cannot evaluate "${value}"`)
}

/** A number or a time in ms: a literal, var(), min(), max(), calc() of two factors or a difference, as the motion tokens are written. */
function amount(value: string, tokens: Map<string, string>): number {
  const text = value.trim()
  const reference = /^var\((--[\w-]+)\)$/.exec(text)
  if (reference) return amount(tokens.get(reference[1]!)!, tokens)
  const call = /^(min|max|calc)\((.+)\)$/s.exec(text)
  if (call?.[1] === 'min' || call?.[1] === 'max') return Math[call[1]](...call[2]!.split(/,(?![^(]*\))/).map(argument => amount(argument, tokens)))
  if (call) {
    const difference = call[2]!.split(/ - (?![^(]*\))/)
    if (difference.length === 2) return amount(difference[0]!, tokens) - amount(difference[1]!.includes(' * ') ? `calc(${difference[1]})` : difference[1]!, tokens)
    return call[2]!.split(/ \* (?![^(]*\))/).map(factor => amount(factor, tokens)).reduce((product, factor) => product * factor)
  }
  const literal = /^(-?\d*\.?\d+)(ms|s|rem)?$/.exec(text)
  if (literal) return Number(literal[1]) * (literal[2] === 'rem' ? 16 : literal[2] === 's' ? 1000 : 1)
  throw new Error(`cannot evaluate "${value}"`)
}

/** Every look: its rules, and what its one plain `:root` block says. */
const looks = readdirSync(join(root, 'ui', 'presets')).map(name => {
  const own = rules(readFileSync(join(root, 'ui', 'presets', name), 'utf8'))
  return { name, rules: own, root: new Map(own.filter(rule => rule.selector === ':root' && rule.media === null).flatMap(rule => rule.declarations)) }
})
const heights = ['--ui-control-h', '--ui-control-h-sm', '--ui-control-h-lg']
const fineHeights: Record<Density, number[]> = { comfortable: [40, 32, 48], compact: [32, 28, 40] }

describe('tokens.css touch floor (D84)', () => {
  for (const density of ['comfortable', 'compact'] as Density[]) {
    test(`${density}, fine pointer: the heights of D38 and no text floor`, () => {
      const tokens = cascade('fine', density)
      expect(heights.map(name => px(tokens.get(name)!, tokens))).toEqual(fineHeights[density])
      expect(px(tokens.get('--ui-field-text-min')!, tokens)).toBe(0)
    })

    test(`${density}, coarse pointer: every height reaches 44px and field text 16px, in every look and at every size of the text`, () => {
      for (const own of [new Map<string, string>(), ...looks.map(({ root: tokens }) => tokens)]) {
        // What the compact density says beats a look, whose block is a plain `:root`.
        const plain = cascade('coarse', 'comfortable')
        const said = [...cascade('coarse', density)].filter(([name, value]) => plain.get(name) !== value)
        const tokens = new Map([...plain, ...own, ...said])
        for (const rem of [12, 14, 16, 20]) {
          for (const name of heights) expect(px(tokens.get(name)!, tokens, rem), `${name} at ${rem}px`).toBeGreaterThanOrEqual(44)
          expect(px(tokens.get('--ui-field-text-min')!, tokens, rem), `at ${rem}px`).toBeGreaterThanOrEqual(16)
        }
      }
    })

    test(`${density}, coarse pointer: each max() starts with the fine value of the density`, () => {
      const coarse = cascade('coarse', density)
      const fine = cascade('fine', density)
      for (const [index, name] of heights.entries()) {
        const first = /^max\(([^,]+),/.exec(coarse.get(name)!)?.[1]
        expect(first, name).toBeDefined()
        expect(px(first!.trim(), fine)).toBe(fineHeights[density][index]!)
      }
    })
  }

  test('no look sets the floors themselves', () => {
    for (const { name, rules: own } of looks) for (const [token] of own.flatMap(rule => rule.declarations)) expect(token, name).not.toMatch(/^--ui-(touch-|field-text-min$)/)
  })

  test('compact density makes no row of a look higher than it is at rest', () => {
    // One line of a row: small text at the usual line height, with its padding, or the least height.
    const row = (tokens: Map<string, string>) => Math.max(px(tokens.get('--ui-table-row-min')!, tokens), 14 * 1.5 + 2 * px(tokens.get('--ui-row-py')!, tokens))
    for (const name of readdirSync(join(root, 'ui', 'presets'))) {
      const own = rules(readFileSync(join(root, 'ui', 'presets', name), 'utf8')).filter(rule => rule.selector === ':root' && rule.media === null).flatMap(rule => rule.declarations)
      const rest = new Map([...cascade('fine', 'comfortable'), ...own])
      expect(row(cascade('fine', 'compact')), name).toBeLessThanOrEqual(row(rest))
      // Nor one of two lines, which has nothing but its padding: slate had 5px at rest and 6px in compact.
      const padding = (tokens: Map<string, string>) => px(tokens.get('--ui-row-py')!, tokens)
      expect(padding(cascade('fine', 'compact')), name).toBeLessThanOrEqual(padding(rest))
    }
  })

  test('a look without a shadow writes one that is not seen: in a list of shadows the word "none" takes the others along', () => {
    // The black head of signal's dialog had lost the line between it and what scrolls under it.
    for (const name of readdirSync(join(root, 'ui', 'presets'))) {
      for (const [token, value] of rules(readFileSync(join(root, 'ui', 'presets', name), 'utf8')).flatMap(rule => rule.declarations)) {
        if (token === '--ui-shadow-md' || token === '--ui-shadow-lg') expect(value, `${name} ${token}`).not.toBe('none')
      }
    }
  })

  test('every size of a field floors its text at --ui-field-text-min', () => {
    const sizes = [...readFileSync(join(root, 'ui', 'Field', 'field.css'), 'utf8').matchAll(/font-size: ([^;}]+)/g)].map(([, size]) => size!)
    expect(sizes).toHaveLength(3)
    for (const size of sizes) expect(size).toStartWith('max(var(--ui-field-text-min), ')
  })
})

describe('the amplitude of motion', () => {
  const at = (amplitude: string) => {
    const tokens = cascade('fine', 'comfortable')
    tokens.set('--ui-motion', amplitude)
    return (name: string) => amount(tokens.get(name)!, tokens)
  }

  test('full: the way, the start scale, the time of a move and the stagger', () => {
    const full = at('1')
    expect(['--ui-travel-sm', '--ui-travel', '--ui-travel-lg'].map(full)).toEqual([4, 8, 24])
    expect(full('--ui-scale-in')).toBeCloseTo(0.96)
    expect([full('--ui-duration-move'), full('--ui-stagger')]).toEqual([200, 30])
  })

  test('a calm look goes half the way in the same time', () => {
    const calm = at('0.5')
    expect(calm('--ui-travel')).toBe(4)
    expect(calm('--ui-scale-in')).toBeCloseTo(0.98)
    expect(calm('--ui-duration-move')).toBe(200)
  })

  test('reduced: nothing travels or grows, a move ends in the next frame, fades keep their time', () => {
    const reduced = at('0')
    for (const name of ['--ui-travel-sm', '--ui-travel', '--ui-travel-lg', '--ui-stagger', '--ui-moves']) expect(reduced(name), name).toBe(0)
    expect(reduced('--ui-scale-in')).toBe(1)
    // Not 0: Vue waits for a transitionend that a transition of 0 never sends.
    expect(reduced('--ui-duration-move')).toBe(0.01)
    expect(reduced('--ui-duration')).toBe(200)
  })

  test('base.css turns it to 0 for the system setting and for data-motion, over any preset', () => {
    const base = readFileSync(join(root, 'ui', 'base.css'), 'utf8')
    const own = rules(base).filter(rule => rule.declarations.some(([name, value]) => name === '--ui-motion' && value === '0'))
    expect(own.map(rule => [rule.media, rule.selector])).toEqual([[null, ':root[data-motion="reduced"]'], ['(prefers-reduced-motion: reduce)', ':root:not([data-motion="full"])']])
    expect(base).not.toMatch(/(transition|animation)-duration/)
    // A look is loaded after it. Its plain `:root` is weaker than both rules; one with an attribute, in a condition or
    // marked important would win, and so would a way of its own that does not ask for the amplitude.
    for (const { name, rules: ways, root: look } of looks) {
      expect(ways.filter(rule => (rule.selector !== ':root' || rule.media !== null) && rule.declarations.some(([token]) => token === '--ui-motion')).map(rule => rule.selector), name).toEqual([])
      expect(ways.flatMap(rule => rule.declarations).filter(([, value]) => value.includes('!important')), name).toEqual([])
      const still = new Map([...cascade('fine', 'comfortable'), ...look, ['--ui-motion', '0']])
      expect(['--ui-travel-sm', '--ui-travel', '--ui-travel-lg', '--ui-stagger', '--ui-moves', '--ui-scale-in', '--ui-duration-move'].map(token => amount(still.get(token)!, still)), name).toEqual([0, 0, 0, 0, 0, 1, 0.01])
    }
  })

  test('nothing is above 400ms, the fade of a changed value aside', () => {
    for (const preset of readdirSync(join(root, 'ui', 'presets'))) {
      const own = rules(readFileSync(join(root, 'ui', 'presets', preset), 'utf8')).flatMap(rule => rule.declarations)
      const tokens = new Map([...cascade('fine', 'comfortable'), ...own])
      const times = [...tokens.keys()].filter(name => name.startsWith('--ui-duration'))
      expect(times.length).toBeGreaterThan(4)
      for (const name of times) expect(amount(tokens.get(name)!, tokens), `${preset} ${name}`).toBeLessThanOrEqual(400)
    }
  })
})

test('the lines of a table end at its text or at the edge of a phone, never between the two', () => {
  const phone = /\[data-size="phone"\] \{[^}]*--ui-page-p: var\((--ui-space-\d)\)/.exec(readFileSync(join(root, 'ui', 'AppShell', 'AppShell.css'), 'utf8'))![1]!
  for (const preset of readdirSync(join(root, 'ui', 'presets'))) {
    const tokens = new Map([css, readFileSync(join(root, 'ui', 'presets', preset), 'utf8')].flatMap(source => rules(source).flatMap(rule => rule.media === null && rule.selector === ':root' ? rule.declarations : [])))
    const out = tokens.get('--ui-table-out')!
    expect([preset, out === '0px' || tokens.get('--ui-table-rule-out') === '0' || (out === `var(${phone})` && tokens.get('--ui-table-inset') === out)]).toEqual([preset, true])
  }
})

test('a Table says itself what draws its lines, so that no piece around it reaches them by the same name', () => {
  const own = new Map(rules(readFileSync(join(root, 'ui', 'Table', 'Table.css'), 'utf8')).find(rule => rule.selector === '.ui-table')!.declarations)
  const used = ['rows.css', 'rows.phone.css', 'TableHead.vue'].flatMap(file => [...readFileSync(join(root, 'ui', 'Table', file), 'utf8').matchAll(/border-image: linear-gradient\((.*)\) 1 0;/g)].flatMap(([, image]) => [...image!.matchAll(/var\((--_[\w-]+)/g)].map(([, name]) => name!)))
  expect(used.length).toBeGreaterThan(8)
  expect([...new Set(used)].filter(name => !own.has(name))).toEqual([])
})

test('on paper the page is alone: the frame of the application and what is pressed in the head of a page are not printed', () => {
  const printed = (file: string): string => /@media print \{([\s\S]*?)\n?\}\s*(?:<\/style>|$)/.exec(readFileSync(join(root, 'ui', file), 'utf8'))?.[1] ?? ''
  expect(printed('AppShell/AppShell.css')).toContain('.ui-app-shell[data-layout][data-size] > :not(.ui-app-shell__body) { display: none; }')
  expect(printed('PageHeader/PageHeader.vue')).toMatch(/\.ui-page-header__up, .*\.ui-page-actions.* \{ display: none; \}/)
  for (const file of ['ActionBar/ActionBar.vue', 'Panes/PaneFoot.vue', 'Panes/PaneRule.vue', 'FilterBar/FilterBar.vue']) expect(readFileSync(join(root, 'ui', file), 'utf8'), file).toMatch(/@media print \{[^}]*\{ display: none; \}/)
})

test('on paper panes end with what stands in them, not with the screen', () => {
  const printed = readFileSync(join(root, 'ui', 'Panes', 'Panes.css'), 'utf8').split('@media print')[1]!
  expect(printed).toContain('position: static; height: auto; overflow: visible;')
  expect(printed).toMatch(/\.ui-panes \{ grid-template-columns: min\(var\(--_list\), \d+%\) minmax\(0, 1fr\) min\(var\(--_side\), \d+%\); \}/)
})

test('on paper a row is whole, and the body of a Card with its title beside it grows by the one that goes to the next sheet', () => {
  expect(readFileSync(join(root, 'ui', 'Table', 'rows.css'), 'utf8').split('@media print')[1]).toContain('.ui-table__row { break-inside: avoid; }')
  expect(readFileSync(join(root, 'ui', 'Card', 'Card.vue'), 'utf8')).toContain('@media print { > .ui-card__main { display: block; } }')
})

test('on paper nothing is printed at the first moment of an animation, and what is one thing stands on one sheet', () => {
  const printed = (...file: string[]): string => readFileSync(join(root, ...file), 'utf8').split('@media print').slice(1).join('')
  expect(printed('ui', 'base.css')).toContain('animation: none !important')
  expect(printed('pages', 'MosaicDashboard', 'MosaicDashboard.vue')).toContain('.mosaic__grid > * { break-inside: avoid; }')
  expect(printed('pages', 'Directory', 'Directory.css')).toContain('.directory__cards > li { break-inside: avoid; }')
})

test('the three stylesheets are imported in their order, everywhere', () => {
  for (const [file, up] of [['demo/src/main.ts', '../../ui'], ['templates/project/main.ts', './ui']]) {
    const source = readFileSync(join(root, file!), 'utf8')
    const places = ['tokens', 'base', 'motion'].map(name => source.indexOf(`import '${up}/${name}.css'`))
    expect(places.every(place => place >= 0), file).toBe(true)
    expect(places, file).toEqual([...places].sort((a, b) => a - b))
  }
})

describe('the card ui/tokens.md', () => {
  const card = readFileSync(join(root, 'ui', 'tokens.md'), 'utf8')
  const scale = /^--ui-(gray|blue|red|green|amber)-\d/

  test('says what every token is for, and names none that is not there', () => {
    const declared = new Set(rules(css).flatMap(rule => rule.declarations.map(([name]) => name)))
    const named = new Set([...card.matchAll(/(--ui-[\w-]*\w)(?![\w*<-])/g)].map(match => match[1]!))
    expect([...declared].filter(name => !scale.test(name) && !named.has(name))).toEqual([])
    expect([...named].filter(name => !declared.has(name))).toEqual([])
  })

  test('the rows of one colour hold only what the defaults are made of', () => {
    const steps = rules(css).flatMap(rule => rule.declarations.map(([name]) => name)).filter(name => scale.test(name))
    expect(steps.length).toBeGreaterThan(20)
    expect(steps.filter(name => !css.includes(`var(${name})`))).toEqual([])
  })

  test('names every shared movement', () => {
    const motion = readFileSync(join(root, 'ui', 'motion.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const classes = new Set([...motion.matchAll(/\.(ui-[a-z]+)/g)].map(match => match[1]!))
    expect(classes.size).toBeGreaterThan(5)
    for (const name of classes) expect(card, name).toContain(name)
  })
})

test('underlined words one can press read --ui-link: in a look the accent may say only what is chosen', () => {
  const sources = ['ui', 'pages'].flatMap(folder => (readdirSync(join(root, folder), { recursive: true }) as string[]).filter(file => /\.(css|vue)$/.test(file) && !file.startsWith('presets')).map(file => join(folder, file)))
  const wrong = sources.flatMap(file => [...readFileSync(join(root, file), 'utf8').matchAll(/([^{}]*)\{([^{}]*)\}/g)]
    .filter(([, , body]) => /[^-]color:\s*var\(--ui-accent/.test(body!) && /text-decoration:\s*underline/.test(body!))
    .map(([, selector]) => `${file}: ${selector!.trim()}`))
  expect(wrong).toEqual([])
})

test('a name registered with @property belongs to its file alone: the browser registers it for the whole page, and var(--name, fallback) then never falls back', () => {
  const sources = ['ui', 'pages'].flatMap(folder => (readdirSync(join(root, folder), { recursive: true }) as string[]).filter(file => /\.(css|vue)$/.test(file)).map(file => join(folder, file))).map(file => [file, readFileSync(join(root, file), 'utf8')] as const)
  for (const [home, source] of sources) {
    for (const [, name] of source.matchAll(/@property\s+(--[\w-]+)/g)) expect(sources.filter(([file, text]) => file !== home && new RegExp(`${name}\\b(?!-)`).test(text)).map(([file]) => `${name} in ${file}`)).toEqual([])
  }
})
