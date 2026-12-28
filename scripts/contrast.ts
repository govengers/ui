// Measures the contrast of every declared text and surface pair in tokens.css and each preset,
// light and dark (D16). A claim in a comment is not a measurement; this is.
// A ground mixed with `transparent` (a track, a skeleton, selected text) is laid on the page's
// grounds first. A preset that leaves out a state, a chart colour or the raised ground fails: they
// would be neutral's, and eight looks would share one palette (`required`).
// It also scans the style blocks of ui/ and pages/ (demos excluded) for a rule that paints
// `color: var(--ui-X)` on `background: var(--ui-Y)` where the pair is neither in `pairs` nor in
// `exemptPairs` (D85). It reads the declarations a rule holds itself, nested rules and at-rules
// included, `var()` with spaces or a fallback, and a background shorthand that starts with the
// token. It does not see: a colour set in one rule on a ground set in another (a hover row, a
// parent's background), a ground that is not the first value of `background` (a gradient,
// `color-mix()`, a colour after an image), inline `style` attributes.

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

type Scheme = 'light' | 'dark'

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]

export interface Pair {
  fg: string
  bg: string
  /** 4.5 for text, 3 for non-text (borders, focus rings, icons), a little over 1 for a ground that must be seen on another. */
  min: number
  /** For a ground that has to stay quiet. */
  max?: number
  /** What lies under a translucent `bg`; the surface when left out. */
  under?: string
  /** One theme only: raised is lighter than the surface in the dark, in the light a line and a shadow do it. */
  scheme?: Scheme
}

const text = (fg: string, ...grounds: string[]): Pair[] => grounds.map(bg => ({ fg, bg, min: 4.5 }))
const mark = (fg: string, ...grounds: string[]): Pair[] => grounds.map(bg => ({ fg, bg, min: 3 }))
/** A ground that has to be seen on others, without a line to help it. */
const seen = (fg: string, min: number, ...grounds: string[]): Pair[] => grounds.map(bg => ({ fg, bg, min }))

/** Every pair a component may paint. Add a pair when a component paints a new combination. */
export const pairs: Pair[] = [
  ...text('--ui-ink', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-surface-3', '--ui-sunk', '--ui-raised', '--ui-card-ground'),
  ...text('--ui-ink-2', '--ui-surface', '--ui-bg', '--ui-surface-2', '--ui-raised'),
  ...text('--ui-muted', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-raised', '--ui-card-ground', '--ui-selected'),
  ...text('--ui-placeholder', '--ui-surface', '--ui-raised'),
  ...text('--ui-surface', '--ui-ink'),

  // Raised is a step of its own in the dark, a hovered row shows on it, a chosen one is quiet but there.
  { fg: '--ui-raised', bg: '--ui-surface', min: 1.07, scheme: 'dark' },
  ...seen('--ui-raised-line', 1.2, '--ui-surface', '--ui-raised'),
  ...seen('--ui-surface-2', 1.06, '--ui-surface', '--ui-raised'),
  ...text('--ui-on-selected', '--ui-selected'),
  { fg: '--ui-selected', bg: '--ui-surface', min: 1.1, max: 1.35 },
  ...seen('--ui-selected', 1.05, '--ui-raised'),
  ...seen('--ui-track', 1.15, '--ui-surface', '--ui-bg', '--ui-raised'),
  ...seen('--ui-skeleton', 1.12, '--ui-surface', '--ui-bg', '--ui-raised'),
  ...text('--ui-on-paper', '--ui-paper', '--ui-paper-mark'),
  ...seen('--ui-paper-mark', 1.1, '--ui-paper'),
  ...['--ui-surface', '--ui-bg', '--ui-raised'].flatMap(under => ['--ui-ink', '--ui-ink-2'].map(fg => ({ fg, bg: '--ui-text-selection', min: 4.5, under }))),
  ...seen('--ui-text-selection', 1.15, '--ui-surface', '--ui-bg', '--ui-raised'),

  ...text('--ui-accent', '--ui-bg', '--ui-surface', '--ui-raised'),
  ...text('--ui-on-accent', '--ui-accent', '--ui-accent-hover', '--ui-accent-active'),
  ...text('--ui-on-primary', '--ui-primary', '--ui-primary-hover', '--ui-primary-active'),
  ...text('--ui-on-accent-soft', '--ui-accent-soft'),
  ...mark('--ui-accent', '--ui-surface-2', '--ui-track'),

  // Danger is text; the filled Button has colours of its own and stands out from the page by itself.
  ...text('--ui-danger', '--ui-surface', '--ui-bg', '--ui-raised'),
  ...text('--ui-on-danger-fill', '--ui-danger-fill', '--ui-danger-fill-hover', '--ui-danger-fill-active'),
  ...mark('--ui-danger-fill', '--ui-surface', '--ui-bg'),
  ...text('--ui-on-danger-soft', '--ui-danger-soft'),
  ...['success', 'warning', 'info'].flatMap(state => [
    ...mark(`--ui-${state}`, '--ui-surface', '--ui-raised', `--ui-${state}-soft`).map(pair => pair.bg.endsWith('-soft') ? { ...pair, min: 2.5 } : pair),
    ...text(`--ui-${state}-ink`, '--ui-surface', '--ui-bg', '--ui-raised'),
    ...text(`--ui-on-${state}-soft`, `--ui-${state}-soft`),
    ...seen(`--ui-${state}-soft`, 1.08, '--ui-surface'),
  ]),
  ...seen('--ui-danger-soft', 1.08, '--ui-surface'),

  ...text('--ui-on-chrome', '--ui-chrome'),
  ...text('--ui-on-nav', '--ui-nav'),
  ...text('--ui-nav-muted', '--ui-nav'),
  ...text('--ui-on-nav-hover', '--ui-nav-hover'),
  ...text('--ui-on-nav-current', '--ui-nav-current'),
  ...text('--ui-on-nav-count', '--ui-nav-count'),
  ...seen('--ui-nav-count', 1.08, '--ui-nav'),
  ...mark('--ui-nav-focus', '--ui-nav'),
  // The focus ring on the current entry is drawn in that entry's ink.
  ...mark('--ui-on-nav-current', '--ui-nav-current'),

  ...text('--ui-on-table-head', '--ui-table-head'),
  ...text('--ui-on-table-head-active', '--ui-table-head'),
  ...text('--ui-ink', '--ui-table-ground', '--ui-table-stripe', '--ui-header-ground'),
  ...text('--ui-muted', '--ui-header-ground', '--ui-table-ground'),
  ...seen('--ui-table-rule', 1.15, '--ui-table-ground'),

  ...mark('--ui-border-strong', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-raised'),
  ...mark('--ui-focus', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-raised'),
  // Chart marks (D115). The status tones reach 3:1 on --ui-surface only, so a chart sits on a Card.
  ...mark('--ui-chart', '--ui-surface', '--ui-bg'),
  { fg: '--ui-chart', bg: '--ui-track', min: 2.5 },
  ...[1, 2, 3, 4, 5, 6].flatMap(slot => mark(`--ui-chart-${slot}`, '--ui-surface', '--ui-bg')),
]

/** What every preset says itself (the text and soft tones of a state are mixed from its mark). */
export const required: readonly string[] = [
  '--ui-raised', '--ui-raised-line', '--ui-danger', '--ui-danger-fill', '--ui-success', '--ui-warning', '--ui-info',
  '--ui-chart', ...[1, 2, 3, 4, 5, 6].map(slot => `--ui-chart-${slot}`),
]

/** The required tokens a preset's stylesheet leaves out. */
export const missing = (css: string): string[] => { const own = readTokens(css); return required.filter(name => !own.has(name)) }

/** Pairs a component paints that are not measured, and why. */
export const exemptPairs: { fg: string; bg: string; why: string }[] = [
  { fg: '--ui-disabled-ink', bg: '--ui-sunk', why: 'disabled controls: inactive components are outside WCAG 2.2 SC 1.4.3' },
  { fg: '--ui-border-strong', bg: '--ui-surface-3', why: "a secondary Button's border on its own pressed ground: 2.46 to 2.75:1, 3:1 against the page outside kept; a press lasts as long as the finger (D104)" },
]

/** The `color` and `background` token pairs of each rule in the style blocks of a .vue or .css source that nobody declared. */
export function undeclaredPairs(source: string): { fg: string; bg: string; selector: string }[] {
  const styles = /<style\b/.test(source) ? [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1]!).join('\n') : source
  const known = [...pairs, ...exemptPairs]
  const out: { fg: string; bg: string; selector: string }[] = []
  for (const rule of styleRules(styles.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    let fg: string | undefined
    let bg: string | undefined
    // The last declaration of a property wins, as in the cascade; a value that does not start with a token is no pair.
    for (const declaration of rule.body.split(';')) {
      const match = /^\s*([\w-]+)\s*:\s*(.*?)\s*$/s.exec(declaration)
      if (!match) continue
      const token = /^var\(\s*(--ui-[\w-]+)\s*[,)]/.exec(match[2]!)?.[1]
      if (match[1] === 'color') fg = token
      else if (match[1] === 'background' || match[1] === 'background-color') bg = token
    }
    if (fg && bg && !known.some(pair => pair.fg === fg && pair.bg === bg)) out.push({ fg, bg, selector: rule.selector })
  }
  return out
}

/** Every style rule with the declarations it holds itself: nested rules are split out with `&` resolved, an at-rule's declarations belong to the rule around it. */
function styleRules(css: string): { selector: string; body: string }[] {
  const out: { selector: string; body: string }[] = []
  const open: { selector: string; body: string }[] = []
  /** The innermost open style rule, skipping at-rules. */
  const outerSelector = () => [...open].reverse().find(rule => !rule.selector.startsWith('@'))?.selector
  let text = ''
  for (const char of css) {
    if (char === '{') {
      const end = text.lastIndexOf(';') + 1
      if (open.length > 0) open.at(-1)!.body += text.slice(0, end)
      const prelude = text.slice(end).trim().replace(/\s+/g, ' ')
      const outer = outerSelector()
      const selector = prelude.startsWith('@') || !outer ? prelude : prelude.includes('&') ? prelude.replaceAll('&', outer) : `${outer} ${prelude}`
      open.push({ selector, body: '' })
      text = ''
    } else if (char === '}') {
      const rule = open.pop()
      if (rule) {
        rule.body += text
        const outer = outerSelector()
        if (!rule.selector.startsWith('@')) out.push(rule)
        else if (outer) out.push({ selector: outer, body: rule.body })
      }
      text = ''
    } else {
      text += char
    }
  }
  return out
}

/** Every .vue and component .css under ui/ and pages/; demos, tokens, base styles, motion, fonts and presets are left out. */
function styleSources(root: string): string[] {
  return ['ui', 'pages'].flatMap(directory => readdirSync(join(root, directory), { recursive: true, encoding: 'utf8' }).map(path => join(root, directory, path)))
    .filter(path => (path.endsWith('.vue') && !path.endsWith('.demo.vue')) || (path.endsWith('.css') && !path.includes('/presets/') && !path.endsWith('/tokens.css') && !path.endsWith('/base.css') && !path.endsWith('/motion.css') && !path.includes('/fonts/')))
    .sort()
}

/** Reads `--name: value;` declarations of a stylesheet, later ones winning. */
export function readTokens(css: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const match of css.matchAll(/(--ui-[\w-]+)\s*:\s*([^;]+);/g)) out.set(match[1]!, match[2]!.trim())
  return out
}

/** Resolves a token to an sRGB triple for one scheme, following var() and light-dark(); a translucent one needs `under`, the colour it lies on. */
export function resolve(tokens: Map<string, string>, name: string, scheme: Scheme, under?: Rgb): Rgb {
  const [r, g, b, alpha] = resolveAlpha(tokens, name, scheme)
  if (alpha === 1) return [r, g, b]
  if (!under) throw new Error(`cannot measure ${name}: it is translucent, say what lies under it`)
  return [r, g, b].map((channel, index) => channel * alpha + under[index]! * (1 - alpha)) as Rgb
}

function resolveAlpha(tokens: Map<string, string>, name: string, scheme: Scheme, depth = 0): Rgba {
  if (depth > 10) throw new Error(`${name}: var() loop`)
  const value = tokens.get(name)
  if (value === undefined) throw new Error(`${name}: not declared`)
  return parseColor(tokens, value, scheme, depth)
}

function parseColor(tokens: Map<string, string>, value: string, scheme: Scheme, depth: number): Rgba {
  if (value === 'transparent') return [0, 0, 0, 0]
  const lightDark = /^light-dark\((.+)\)$/s.exec(value)
  if (lightDark) {
    const [light, dark] = splitTop(lightDark[1]!)
    return parseColor(tokens, (scheme === 'light' ? light : dark)!.trim(), scheme, depth)
  }
  const reference = /^var\((--[\w-]+)\)$/.exec(value)
  if (reference) return resolveAlpha(tokens, reference[1]!, scheme, depth + 1)
  const hex = /^#([0-9a-f]{6})$/i.exec(value)
  if (hex) {
    const n = parseInt(hex[1]!, 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]
  }
  const mix = /^color-mix\(\s*in srgb\s*,(.+)\)$/s.exec(value)
  if (mix) return mixColors(tokens, value, mix[1]!, scheme, depth)
  throw new Error(`cannot measure "${value}": use a hex colour, a var() of one or color-mix(in srgb, ...) of two`)
}

/**
 * color-mix(in srgb, A p%, B q%) as CSS Color 5 computes it: channel by channel in gamma-encoded
 * sRGB, premultiplied, so a mix with `transparent` keeps its colour and turns thinner. A missing
 * percentage is the rest of 100, none is half each, a sum over 100 is scaled down; a sum under 100
 * makes the colour translucent in a way nobody means, so it is refused. A percentage over 100 is
 * invalid CSS: the browser drops the declaration, so the script refuses it rather than measure it.
 */
function mixColors(tokens: Map<string, string>, value: string, args: string, scheme: Scheme, depth: number): Rgba {
  const [first, second] = splitTop(args).map(part => /^(.*?)(?:\s+(\d*\.?\d+)%)?$/s.exec(part.trim())!)
  const p1 = first![2] === undefined ? undefined : Number(first![2]) / 100
  const p2 = second![2] === undefined ? undefined : Number(second![2]) / 100
  if ((p1 ?? 0) > 1 || (p2 ?? 0) > 1) throw new Error(`cannot measure "${value}": a percentage over 100% is invalid`)
  const [w1, w2] = [p1 ?? (p2 === undefined ? 0.5 : 1 - p2), p2 ?? (p1 === undefined ? 0.5 : 1 - p1)]
  if (w1 + w2 < 1 - 1e-9) throw new Error(`cannot measure "${value}": percentages under 100% in sum make it translucent`)
  const a = parseColor(tokens, first![1]!, scheme, depth)
  const b = parseColor(tokens, second![1]!, scheme, depth)
  const [share1, share2] = [w1 / (w1 + w2), w2 / (w1 + w2)]
  const alpha = a[3] * share1 + b[3] * share2
  const channel = (index: 0 | 1 | 2): number => alpha === 0 ? 0 : (a[index] * a[3] * share1 + b[index] * b[3] * share2) / alpha
  return [channel(0), channel(1), channel(2), alpha]
}

/** Splits "a, b" at the top-level comma (inside nested parentheses commas are kept). */
function splitTop(text: string): [string, string] {
  let level = 0
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '(') level += 1
    else if (char === ')') level -= 1
    else if (char === ',' && level === 0) return [text.slice(0, index), text.slice(index + 1)]
  }
  throw new Error(`light-dark needs two values: ${text}`)
}

export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function luminance([r, g, b]: Rgb): number {
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export interface Measurement extends Pair { scheme: Scheme; ratio: number; ok: boolean }

/** Every pair of one stylesheet (tokens.css, then the preset) in both themes: the one gate for shipped and derived presets. */
export function measureTokens(tokens: Map<string, string>): Measurement[] {
  return (['light', 'dark'] as Scheme[]).flatMap(scheme => pairs.filter(pair => pair.scheme === undefined || pair.scheme === scheme).map(pair => {
    const ground = resolve(tokens, pair.bg, scheme, resolve(tokens, pair.under ?? '--ui-surface', scheme))
    const ratio = contrast(resolve(tokens, pair.fg, scheme, ground), ground)
    return { ...pair, scheme, ratio, ok: ratio >= pair.min && ratio <= (pair.max ?? Infinity) }
  }))
}

export function measure(root: string): (Measurement & { preset: string })[] {
  const base = readFileSync(join(root, 'ui', 'tokens.css'), 'utf8')
  return presetFiles(root).flatMap(({ preset, css }) => measureTokens(readTokens(`${base}\n${css}`)).map(result => ({ preset, ...result })))
}

function presetFiles(root: string): { preset: string; css: string }[] {
  const directory = join(root, 'ui', 'presets')
  return readdirSync(directory).filter(name => name.endsWith('.css')).sort().map(name => ({ preset: name.replace(/\.css$/, ''), css: readFileSync(join(directory, name), 'utf8') }))
}

if (import.meta.main) {
  const root = join(import.meta.dir, '..')
  const results = measure(root)
  const failures = results.filter(result => !result.ok)
  for (const result of results) {
    if (!result.ok || process.argv.includes('--all')) {
      const limit = result.max === undefined ? `min ${result.min}` : `${result.min} to ${result.max}`
      console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${result.preset.padEnd(8)} ${result.scheme.padEnd(5)} ${result.fg.padEnd(22)} on ${result.bg.padEnd(18)}${result.under ? ` over ${result.under}` : ''} ${result.ratio.toFixed(2)} (${limit})`)
    }
  }
  console.log(`${results.length - failures.length}/${results.length} pairs pass`)
  const left = presetFiles(root).flatMap(({ preset, css }) => missing(css).map(name => `${preset}.css: ${name}`))
  for (const line of left) console.log(line)
  console.log(`${left.length} tokens missing that every preset sets itself`)
  const sources = styleSources(root)
  const undeclared = sources.flatMap(path => undeclaredPairs(readFileSync(path, 'utf8')).map(pair => ({ ...pair, path: relative(root, path) })))
  for (const pair of undeclared) console.log(`${pair.path}: ${pair.selector} ${pair.fg} on ${pair.bg}`)
  console.log(`${undeclared.length} undeclared pairs in ${sources.length} style sources (add the pair to \`pairs\` or, with a reason, to \`exemptPairs\`)`)
  if (failures.length > 0 || left.length > 0 || undeclared.length > 0) process.exit(1)
}
