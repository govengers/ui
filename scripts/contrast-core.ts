// The measuring half of contrast.ts: which token pairs a piece may paint, and the ratio of each in
// both themes, from the text of a stylesheet alone. No file and no process in here, so the published
// site measures a look in the browser with the same functions the gate uses (demo/src/site/guides).

import { paintedRgb, rgbToOklch } from './brand/oklch'

export type Scheme = 'light' | 'dark'

export type Rgb = [number, number, number]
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
  /** What `currentColor` is there: the ink of the text on that ground. */
  ink?: string
  /** One theme only: raised is lighter than the surface in the dark, in the light a line and a shadow do it. */
  scheme?: Scheme
  /** The token that is `dark` where a look writes on this ground in its night colours by day too. */
  schemeOf?: string
  /** The box that sets this theme paints its ground itself (a Banner), so `bg` is resolved in it, too; else the ground is the frame's. */
  own?: boolean
  /** A look may leave it out with `transparent`: a count without a pill. Then there is nothing to see. */
  optional?: boolean
}

const text = (fg: string, ...grounds: string[]): Pair[] => grounds.map(bg => ({ fg, bg, min: 4.5 }))
const mark = (fg: string, ...grounds: string[]): Pair[] => grounds.map(bg => ({ fg, bg, min: 3 }))
/** A ground that has to be seen on others, without a line to help it. */
const seen = (fg: string, min: number, ...grounds: string[]): Pair[] => grounds.map(bg => ({ fg, bg, min }))

/** Every pair a component may paint. Add a pair when a component paints a new combination. */
export const pairs: Pair[] = [
  ...text('--ui-ink', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-surface-3', '--ui-sunk', '--ui-raised', '--ui-card-ground', '--ui-field-ground', '--ui-field-autofill'),
  ...text('--ui-ink-2', '--ui-surface', '--ui-bg', '--ui-raised'),
  ...text('--ui-muted', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-sunk', '--ui-raised', '--ui-card-ground', '--ui-selected'),
  ...text('--ui-placeholder', '--ui-surface', '--ui-raised', '--ui-field-ground'),
  ...text('--ui-muted', '--ui-field-ground'),
  ...text('--ui-surface', '--ui-ink', '--ui-muted'),

  // Raised is a step of its own in the dark, a hovered row shows on it, a chosen one is quiet but there.
  { fg: '--ui-raised', bg: '--ui-surface', min: 1.07, scheme: 'dark' },
  ...seen('--ui-raised-line', 1.2, '--ui-surface', '--ui-raised'),
  ...seen('--ui-surface-2', 1.06, '--ui-surface', '--ui-raised'),
  ...text('--ui-on-selected', '--ui-selected'),
  { fg: '--ui-selected', bg: '--ui-surface', min: 1.1, max: 1.35 },
  // On the page itself. That it is seen there is a distance of colours, not of brightness: contrast.test.ts.
  ...text('--ui-on-selected', '--ui-selected-page'), ...text('--ui-muted', '--ui-selected-page'),
  ...seen('--ui-selected', 1.05, '--ui-raised'),
  // The one that is on in a control: quiet or full, its words and its number are read.
  ...text('--ui-on-current', '--ui-current'),
  ...text('--ui-on-current-count', '--ui-current'),
  ...seen('--ui-current', 1.1, '--ui-surface'),
  ...seen('--ui-track', 1.15, '--ui-surface', '--ui-bg', '--ui-raised'),
  // A placeholder stands wherever text will stand, also in the dark parts of the shell and on paper.
  ...[
    ...['--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-sunk', '--ui-raised', '--ui-card-ground', '--ui-table-ground', '--ui-table-stripe', '--ui-header-ground'].map(bg => [bg, '--ui-ink']),
    ['--ui-surface', '--ui-muted'], ['--ui-bg', '--ui-muted'], ['--ui-selected', '--ui-on-selected'], ['--ui-paper', '--ui-on-paper'],
    ['--ui-chrome', '--ui-on-chrome'], ['--ui-nav', '--ui-on-nav'],
  ].map(([bg, ink]): Pair => ({ fg: '--ui-skeleton', bg: bg!, ink: ink!, min: 1.2 })),
  ...text('--ui-on-paper', '--ui-paper', '--ui-paper-mark'),
  ...seen('--ui-paper-mark', 1.1, '--ui-paper'),
  ...['--ui-surface', '--ui-bg', '--ui-raised'].flatMap(under => ['--ui-ink', '--ui-ink-2'].map(fg => ({ fg, bg: '--ui-text-selection', min: 4.5, under }))),
  // Quiet words and bad news that are selected: for as long as that lasts they are at least seen, about 3. A link
  // has the hue of the selection itself and is told by its line.
  ...['--ui-surface', '--ui-bg', '--ui-raised'].flatMap(under => ['--ui-muted', '--ui-danger'].map(fg => ({ fg, bg: '--ui-text-selection', min: 2.9, under }))),
  ...seen('--ui-text-selection', 1.15, '--ui-surface', '--ui-bg', '--ui-raised'),

  ...text('--ui-accent', '--ui-bg', '--ui-surface', '--ui-raised'),
  ...text('--ui-link', '--ui-bg', '--ui-surface', '--ui-raised'),
  // The row under the pointer, and the entry of a menu: what stands there in a colour keeps it.
  ...['--ui-ink-2', '--ui-link', '--ui-danger', '--ui-success-ink', '--ui-warning-ink', '--ui-info-ink'].flatMap(fg => text(fg, '--ui-surface-2')),
  ...text('--ui-link-hover', '--ui-bg', '--ui-surface', '--ui-raised'),
  // A ghost Button stands in the bar over ticked rows, too.
  // Also a name that opens a row (`--ui-link-name`), under the pointer too.
  ...text('--ui-button-word', '--ui-bg', '--ui-surface', '--ui-raised', '--ui-selected', '--ui-surface-2'),
  ...text('--ui-on-accent', '--ui-accent', '--ui-accent-hover', '--ui-accent-active'),
  ...text('--ui-on-primary', '--ui-primary', '--ui-primary-hover', '--ui-primary-active'),
  ...text('--ui-on-accent-soft', '--ui-accent-soft'),
  ...text('--ui-on-badge-accent', '--ui-badge-accent'),
  ...text('--ui-ink', '--ui-field-focus'),
  ...text('--ui-field-ink', '--ui-surface', '--ui-field-ground', '--ui-raised', '--ui-field-focus', '--ui-field-autofill'),
  ...text('--ui-placeholder', '--ui-field-focus'),
  ...mark('--ui-focus', '--ui-field-focus'),
  // The other Buttons: their grounds may be mixed from the ink, and they stand on all of these.
  ...['--ui-surface', '--ui-bg', '--ui-raised'].flatMap(under => [
    ...['--ui-button-ground', '--ui-button-hover', '--ui-button-press'].map((bg): Pair => ({ fg: '--ui-ink', bg, min: 4.5, under })),
    ...['--ui-button-hover', '--ui-button-press'].map((bg): Pair => ({ fg: '--ui-button-word-hover', bg, min: 4.5, under })),
    { fg: '--ui-danger', bg: '--ui-button-ground', min: 4.5, under },
    // The segments that are not chosen, in the trough of a SegmentedControl.
    { fg: '--ui-muted', bg: '--ui-button-ground', min: 4.5, under },
  ]),
  ...mark('--ui-accent', '--ui-surface-2', '--ui-track'),
  // The filled part of a ProgressBar on the rest of it.
  { fg: '--ui-info', bg: '--ui-track', min: 2.5 },

  // Danger is text; the filled Button has colours of its own and stands out from the page by itself.
  // Also in a row that is ticked: "7 days late".
  ...text('--ui-danger', '--ui-surface', '--ui-bg', '--ui-raised', '--ui-surface-2', '--ui-selected', '--ui-table-ground'),
  ...text('--ui-on-danger-fill', '--ui-danger-fill', '--ui-danger-fill-hover', '--ui-danger-fill-active'),
  ...mark('--ui-danger-fill', '--ui-surface', '--ui-bg'),
  ...text('--ui-on-danger-soft', '--ui-danger-soft'),
  ...['success', 'warning', 'info'].flatMap(state => [
    ...mark(`--ui-${state}`, '--ui-surface', '--ui-raised', `--ui-${state}-soft`).map(pair => pair.bg.endsWith('-soft') ? { ...pair, min: 2.5 } : pair),
    // Also in a row under the pointer and in one that is open.
    ...text(`--ui-${state}-ink`, '--ui-surface', '--ui-bg', '--ui-raised', '--ui-surface-2', '--ui-selected'),
    ...text(`--ui-on-${state}-soft`, `--ui-${state}-soft`),
    ...seen(`--ui-${state}-soft`, 1.08, '--ui-surface'),
    // A tick drawn in the ground's colour on a filled mark.
    ...mark('--ui-surface', `--ui-${state}`),
  ]),
  ...mark('--ui-surface', '--ui-danger'),
  ...seen('--ui-danger-soft', 1.08, '--ui-surface'),
  ...mark('--ui-danger', '--ui-danger-soft'),
  // A Banner writes in ink and lets the ground and the sign speak.
  ...text('--ui-ink', '--ui-danger-soft', '--ui-success-soft', '--ui-warning-soft', '--ui-info-soft'),
  ...text('--ui-ink-2', '--ui-danger-soft', '--ui-success-soft', '--ui-warning-soft', '--ui-info-soft'),
  // Unless its ground is a board of its own: there the title may be lit in the colour of the state. A Toast is one, too.
  ...['--ui-ink', '--ui-ink-2', '--ui-muted', '--ui-danger', '--ui-success-ink', '--ui-warning-ink', '--ui-info-ink'].map((fg): Pair => ({ fg, bg: '--ui-banner-ground', min: 4.5, under: '--ui-surface', schemeOf: '--ui-banner-scheme', own: true })),

  // The head of a Dialog or Sheet: on the panel, or on the band a look gives it.
  ...['--ui-ink', '--ui-ink-2', '--ui-muted'].map((fg): Pair => ({ fg, bg: '--ui-modal-head', min: 4.5, under: '--ui-raised', schemeOf: '--ui-modal-head-scheme' })),
  ...mark('--ui-focus', '--ui-modal-head').map((pair): Pair => ({ ...pair, under: '--ui-raised', schemeOf: '--ui-modal-head-scheme' })),
  ...text('--ui-on-chrome', '--ui-chrome'),
  ...text('--ui-on-bare', '--ui-bare'),
  ...mark('--ui-brand-mark', '--ui-chrome'),
  // The strip at the foot of the screen: words, hours, the marks of a day, a ring.
  ...[...text('--ui-ink', '--ui-strip'), ...text('--ui-ink-2', '--ui-strip'), ...text('--ui-muted', '--ui-strip'), ...mark('--ui-chart', '--ui-strip'), ...mark('--ui-danger', '--ui-strip'), ...mark('--ui-focus', '--ui-strip')]
    .map((pair): Pair => ({ ...pair, schemeOf: '--ui-strip-scheme' })),
  // Who is there: the mark of an Avatar in the frame, in its night colour where the ground is dark by day.
  ...[...mark('--ui-success', '--ui-nav'), ...mark('--ui-danger', '--ui-nav')].map((pair): Pair => ({ ...pair, schemeOf: '--ui-nav-scheme' })),
  ...[...mark('--ui-success', '--ui-chrome'), ...mark('--ui-danger', '--ui-chrome')].map((pair): Pair => ({ ...pair, schemeOf: '--ui-chrome-scheme' })),
  ...text('--ui-on-nav', '--ui-nav'),
  ...text('--ui-nav-muted', '--ui-nav'),
  ...text('--ui-on-nav-hover', '--ui-nav-hover'),
  // The focus ring on the current entry is drawn in that entry's ink.
  { fg: '--ui-on-nav-current', bg: '--ui-nav-current', min: 4.5, under: '--ui-nav' },
  { fg: '--ui-on-sidebar-current', bg: '--ui-sidebar-current', min: 4.5, under: '--ui-nav' },
  { fg: '--ui-on-nav-count', bg: '--ui-nav-count', min: 4.5, under: '--ui-nav' },
  { fg: '--ui-nav-count', bg: '--ui-nav', min: 1.08, optional: true },
  ...text('--ui-on-nav-signal', '--ui-nav-signal'),
  ...mark('--ui-nav-focus', '--ui-nav', '--ui-nav-hover'),

  // Without a ground of its own the current tab stands on the page or its header.
  ...text('--ui-on-tab', '--ui-tab-ground'),
  ...text('--ui-on-table-head', '--ui-table-head'),
  ...text('--ui-on-table-head-active', '--ui-table-head'),
  ...text('--ui-ink', '--ui-table-ground', '--ui-table-stripe', '--ui-table-group', '--ui-header-ground'),
  ...text('--ui-muted', '--ui-header-ground', '--ui-table-ground', '--ui-table-stripe', '--ui-table-group'),
  // `transparent` is a decision: rows that are parted by their height alone.
  { fg: '--ui-table-rule', bg: '--ui-table-ground', min: 1.15, optional: true },
  ...text('--ui-on-tab', '--ui-tab-ground').map(pair => ({ ...pair, under: '--ui-bg' })),
  ...['--ui-surface', '--ui-bg'].map((under): Pair => ({ fg: '--ui-on-tab-count', bg: '--ui-tab-ground', min: 4.5, under })),
  ...text('--ui-ink', '--ui-tab-hover'), ...text('--ui-muted', '--ui-tab-hover'),

  // The box of a tick stands in an open row, too.
  ...mark('--ui-border-strong', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-raised', '--ui-field-ground', '--ui-selected'),
  // What is not available may be quiet, but whoever looks for it in a menu has to find its name.
  { fg: '--ui-disabled-ink', bg: '--ui-raised', min: 3 },
  { fg: '--ui-disabled-ink', bg: '--ui-surface', min: 3 },
  ...mark('--ui-field-line-hover', '--ui-bg', '--ui-surface', '--ui-raised', '--ui-field-ground'),
  ...mark('--ui-focus', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-raised'),
  // Chart marks (D115). The status tones reach 3:1 on --ui-surface only, so a chart sits on a Card.
  ...mark('--ui-chart', '--ui-surface', '--ui-bg'),
  { fg: '--ui-chart', bg: '--ui-track', min: 2.5 },
  // On the ground of a row under the pointer, of a pressed card and of the bar that is read, too.
  ...mark('--ui-chart-quiet', '--ui-surface', '--ui-bg', '--ui-surface-2'),
  ...mark('--ui-chart-mark', '--ui-surface', '--ui-bg'),
  ...[1, 2, 3, 4, 5, 6].flatMap(slot => mark(`--ui-chart-${slot}`, '--ui-surface', '--ui-bg')),
]

/** What every preset says itself (the text and soft tones of a state are mixed from its mark). */
export const required: readonly string[] = [
  '--ui-raised', '--ui-raised-line', '--ui-danger', '--ui-danger-fill', '--ui-success', '--ui-warning', '--ui-info',
  '--ui-chart', ...[1, 2, 3, 4, 5, 6].map(slot => `--ui-chart-${slot}`),
]

/** The required tokens a preset's stylesheet leaves out. */
export const missing = (css: string): string[] => { const own = readTokens(css); return required.filter(name => !own.has(name)) }

/** The tokens a preset sets elsewhere than on `:root`: under a density or a query the look would be another one than the measured. */
export function conditional(css: string): string[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const open: string[] = []
  const out: string[] = []
  let from = 0
  for (let index = 0; index < text.length; index += 1) {
    if (!/[{};]/.test(text[index]!)) continue
    const part = text.slice(from, index).trim()
    if (text[index] === '{') open.push(part)
    else {
      const name = /^(--ui-[\w-]+)\s*:/.exec(part)?.[1]
      if (name && open.join(' ') !== ':root') out.push(`${name} under ${open.join(' ')}`)
      if (text[index] === '}') open.pop()
    }
    from = index + 1
  }
  return out
}

/** A stylesheet as a browser reads it that fulfils none of its `@supports`. */
export function withoutSupports(css: string): string {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const start = text.indexOf('@supports')
  if (start < 0) return text
  let depth = 0
  let end = text.indexOf('{', start)
  do { depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0; end += 1 } while (depth > 0 && end < text.length)
  return text.slice(0, start) + withoutSupports(text.slice(end))
}

/** Reads the `--name: value` declarations of a stylesheet, later ones winning: tokens.css gives its colours on `:root` alone, and so does a preset (`conditional`). */
export function readTokens(css: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const match of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--ui-[\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) out.set(match[1]!, match[2]!.trim())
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
  if (value === 'currentColor') return resolveAlpha(tokens, value, scheme, depth + 1)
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
  // Lightness and chroma of its own, the hue from the colour, moved on at most.
  const relative = /^oklch\(from (\S+) ([\d.]+) ([\d.]+) (?:h|calc\(h \+ ([\d.]+)\))\)$/.exec(value)
  if (relative) {
    const [r, g, b, alpha] = parseColor(tokens, relative[1]!, scheme, depth)
    return [...paintedRgb({ l: Number(relative[2]), c: Number(relative[3]), h: rgbToOklch([r, g, b]).h + Number(relative[4] ?? 0) }), alpha]
  }
  const mix = /^color-mix\(\s*in srgb\s*,(.+)\)$/s.exec(value)
  if (mix) return mixColors(tokens, value, mix[1]!, scheme, depth)
  throw new Error(`cannot measure "${value}": use a hex colour, a var() of one, color-mix(in srgb, ...) of two or oklch(from one, its own lightness and chroma, h)`)
}

/**
 * color-mix(in srgb, A p%, B q%) as CSS Color 5 computes it: channel by channel in gamma-encoded
 * sRGB, premultiplied, so a mix with `transparent` keeps its colour and turns thinner. A missing
 * percentage is the rest of 100, none is half each, a sum over 100 is scaled down; a sum under 100
 * makes the colour translucent in a way nobody means, so it is refused. A percentage over 100 is
 * invalid CSS: the browser drops the declaration, so the script refuses it rather than measure it.
 */
function mixColors(tokens: Map<string, string>, value: string, args: string, scheme: Scheme, depth: number): Rgba {
  // A share may be a token of the look (--ui-avatar-tint).
  const said = args.replace(/var\((--[\w-]+)\)/g, (whole, name: string) => (/^[\d.]+%$/.test(tokens.get(name) ?? '') ? tokens.get(name)! : whole))
  const [first, second] = splitTop(said).map(part => /^(.*?)(?:\s+(\d*\.?\d+)%)?$/s.exec(part.trim())!)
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

/** The theme whose colours stand on the ground of a pair. */
export const inkScheme = (tokens: Map<string, string>, pair: Pair, scheme: Scheme): Scheme => (pair.schemeOf !== undefined && tokens.get(pair.schemeOf) === 'dark' ? 'dark' : scheme)

export interface Measurement extends Pair { scheme: Scheme; ratio: number; ok: boolean }

/** Every pair of one stylesheet (tokens.css, then the preset) in both themes: the one gate for shipped and derived presets. */
export function measureTokens(tokens: Map<string, string>): Measurement[] {
  return (['light', 'dark'] as Scheme[]).flatMap(scheme => pairs.filter(pair => (pair.scheme === undefined || pair.scheme === scheme) && !(pair.optional && resolveAlpha(tokens, pair.fg, scheme)[3] === 0)).map(pair => {
    const ground = resolve(tokens, pair.bg, pair.own ? inkScheme(tokens, pair, scheme) : scheme, resolve(tokens, pair.under ?? '--ui-surface', scheme))
    const inked = pair.ink ? new Map([...tokens, ['currentColor', `var(${pair.ink})`]]) : tokens
    const ratio = contrast(resolve(inked, pair.fg, inkScheme(tokens, pair, scheme), ground), ground)
    return { ...pair, scheme, ratio, ok: ratio >= pair.min && ratio <= (pair.max ?? Infinity) }
  }))
}
