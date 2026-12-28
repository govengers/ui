// The blend: the closest look gives the structure (how light each ground is, how far text stands
// off, which parts are dark), the brand gives hue, marks, type and shape. Every pair of contrast.ts
// is then measured and repaired, so a derived preset passes the same gate as a shipped one.
import { contrast, inkScheme, pairs, readTokens, resolve } from '../contrast-core'
import type { Brand, Face } from './brand'
import { hexToOklch, hueDistance, oklchToHex, parseHex, toHex, type Oklch } from './oklch'

/** accent: colours only; balanced: colours, type and the middle of both shapes; brand: the brand's type and shape. */
export type Blend = 'accent' | 'balanced' | 'brand'
export const blends: readonly Blend[] = ['accent', 'balanced', 'brand']
type Scheme = 'light' | 'dark'
const schemes: readonly Scheme[] = ['light', 'dark']

export interface Derived {
  tokens: Map<string, Record<Scheme, string>>
  /** Lengths, faces and shadows: one value for both themes. */
  plain: Map<string, string>
  /** What the brand's colours became, and why: for DESIGN.md. */
  notes: string[]
}

export const ratio = (a: string, b: string): number => contrast(parseHex(a), parseHex(b))
const chromatic = (hex: string): boolean => hexToOklch(hex).c >= 0.04
const chromaOf = (hex: string): number => hexToOklch(hex).c
const isRed = (hex: string): boolean => { const { c, h } = hexToOklch(hex); return c >= 0.1 && hueDistance(h, 27) <= 16 }
export const at = (colour: Oklch, change: Partial<Oklch>): string => oklchToHex({ ...colour, ...change })

/** Moves a colour's lightness, and nothing else, until it stands off every ground; undefined when no lightness does. */
export function standOff(hex: string, grounds: readonly string[], min: number, scheme: Scheme): string | undefined {
  const colour = hexToOklch(hex)
  const fits = (candidate: string): boolean => grounds.every(ground => ratio(candidate, ground) >= min)
  if (fits(hex)) return hex
  // Text grows darker in light themes and lighter in dark ones; the other way only when that fails.
  for (const direction of scheme === 'light' ? [-1, 1] : [1, -1]) {
    for (let step = 1; step <= 200; step += 1) {
      const l = colour.l + direction * step * 0.005
      if (l < 0 || l > 1) break
      const candidate = at(colour, { l })
      if (fits(candidate)) return candidate
    }
  }
  return undefined
}

/** The readable text colour on a ground: near-white or the brand's near-black, whichever stands off further. */
export const textOn = (ground: string, dark: string): string => (ratio('#ffffff', ground) >= ratio(dark, ground) ? '#ffffff' : dark)

const stacks: Record<Face['category'], string> = {
  sans: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  serif: '"Iowan Old Style", "Palatino Linotype", Palatino, "Bitstream Charter", Charter, Georgia, serif',
  rounded: 'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", Quicksand, Nunito, sans-serif',
  condensed: '"Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
}
export const stack = (face: Face): string => `"${face.family}", ${stacks[face.category]}`

const neutrals = ['--ui-raised', '--ui-raised-line', '--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-sunk', '--ui-ink', '--ui-ink-2', '--ui-muted', '--ui-placeholder', '--ui-border', '--ui-border-strong', '--ui-divider']
/** What a state means does not depend on the brand: the look's own marks come along, and the text and soft tones are mixed from them. */
const states = ['--ui-danger', '--ui-danger-fill', '--ui-danger-fill-hover', '--ui-danger-fill-active', '--ui-on-danger-fill', '--ui-success', '--ui-warning']

export function derive(brand: Brand, tokensCss: string, baseCss: string, blend: Blend): Derived {
  const base = readTokens(`${tokensCss}\n${baseCss}`)
  const defaults = readTokens(tokensCss)
  /** What the look sets itself. */
  const written = readTokens(baseCss)
  const from = (name: string, scheme: Scheme): Oklch => hexToOklch(toHex(resolve(base, name, scheme)))
  /** The look writes the current area on the navigation itself, without a plate. */
  const unplated = base.get('--ui-nav-current') === 'transparent'
  /** Its current area is a white plate, the sign one knows the look by. It stays white: the brand has the dark parts. */
  const whitePlate = written.get('--ui-nav-current')?.includes('#') === true && schemes.every(scheme => from('--ui-nav-current', scheme).c < 0.01)
  const { primary, secondary, ink, ground, nav } = brand.colours
  const notes: string[] = []
  const tokens = new Map<string, Record<Scheme, string>>()
  const set = (name: string, scheme: Scheme, value: string): void => { tokens.set(name, { ...(tokens.get(name) ?? { light: value, dark: value }), [scheme]: value }) }
  const get = (name: string, scheme: Scheme): string => tokens.get(name)![scheme]

  // The colour that marks links and state: the primary; the secondary when the primary is black or
  // grey, or too faint for text while the secondary is not (darkened orange is brown, not the brand).
  const page = ground ?? '#ffffff'
  const reads = (hex: string): boolean => chromatic(hex) && ratio(hex, page) >= 4.5
  const mark = secondary && chromatic(secondary) && (!chromatic(primary) || (!reads(primary) && reads(secondary))) ? secondary : primary
  const hue = hexToOklch([ground, ink, mark].find(colour => colour !== undefined && hexToOklch(colour).c >= 0.008) ?? mark).h
  // A red hue in large grounds reads as pink and in dark parts as brown: such a brand gets grey
  // grounds and near-black dark parts, and its red stays on the marks. A ground the sheet names counts.
  const fleshy = hueDistance(hue, 25) <= 30 && !(ground && chromaOf(ground) >= 0.008)
  const tint = fleshy ? 0.12 : 1
  const strength = { accent: 0.3, balanced: 0.65, brand: 1 }[blend]
  if (mark !== primary) notes.push(chromatic(primary)
    ? `${primary} is ${ratio(primary, page).toFixed(1)}:1 on the page, too faint for text (4.5:1), so links, focus and charts use the secondary ${mark}. The primary Button keeps ${primary}.`
    : `The primary ${primary} has no hue, so links, focus and charts use ${mark}.`)

  // A red brand: its Buttons would look like Delete. The brand's red stays on links, navigation and charts.
  const red = isRed(primary)
  const button = red && !brand.redPrimary ? (ink ?? at({ l: 0.26, c: 0.02, h: hexToOklch(primary).h }, {})) : primary
  if (red) notes.push(brand.redPrimary
    ? `The primary Button keeps the brand red ${primary} by decision. Every destructive Button must then say what it deletes, never sit next to the primary one, and ask first.`
    : `The brand red ${primary} would make every primary Button look like Delete. The primary Button uses ${button}; the red marks links, the current page and charts. To decide otherwise, set "redPrimary": true.`)

  for (const scheme of schemes) {
    const dark = scheme === 'dark'
    for (const name of neutrals) {
      const colour = from(name, scheme)
      set(name, scheme, at(colour, { h: hue, c: Math.min(colour.c, 0.05) * tint }))
    }
    if (!dark && ground && blend !== 'accent') set('--ui-bg', scheme, ground)
    if (!dark && ink) set('--ui-ink', scheme, ink)
    for (const name of states) set(name, scheme, toHex(resolve(base, name, scheme)))
    const grounds = [get('--ui-bg', scheme), get('--ui-surface', scheme)]
    const deep = at({ l: 0.18, c: Math.min(hexToOklch(mark).c, 0.03), h: hue }, {})

    // Links and state: readable as text on both grounds.
    const accent = standOff(mark, grounds, 4.5, scheme)!
    set('--ui-accent', scheme, accent)
    set('--ui-on-accent', scheme, textOn(accent, deep))
    // Hover moves away from the text on it, so the text only gets clearer.
    const away = (hex: string, on: string, by: number): string => { const colour = hexToOklch(hex); return at(colour, { l: colour.l + (hexToOklch(on).l > colour.l ? -by : by) }) }
    set('--ui-accent-hover', scheme, away(accent, get('--ui-on-accent', scheme), 0.06))
    const markLch = hexToOklch(mark)
    set('--ui-accent-soft', scheme, at(markLch, dark ? { l: 0.33, c: Math.min(markLch.c, 0.07) } : { l: 0.925, c: Math.min(markLch.c, 0.045) }))
    set('--ui-on-accent-soft', scheme, standOff(accent, [get('--ui-accent-soft', scheme)], 5, scheme)!)
    // Chosen rows: the mark in the surface, just strong enough to be seen.
    const surface = get('--ui-surface', scheme)
    const mixed = (share: number): string => toHex(parseHex(accent).map((channel, index) => channel * share + parseHex(surface)[index]! * (1 - share)))
    let share = 0.05
    while (share < 0.4 && ratio(mixed(share), surface) < 1.18) share += 0.01
    set('--ui-selected', scheme, mixed(share))
    set('--ui-focus', scheme, standOff(mark, [...grounds, get('--ui-surface-2', scheme)], 3, scheme)!)
    set('--ui-chart', scheme, standOff(mark, grounds, 3, scheme)!)
    // Selected text: the mark as thin as it has to be for the text on every ground, and still seen.
    const under = [...grounds, get('--ui-raised', scheme)]
    // A link stands in the row under the pointer as well.
    set('--ui-link', scheme, standOff(accent, [...under, get('--ui-surface-2', scheme)], 4.52, scheme) ?? accent)
    const laid = (part: number, on: string): string => toHex(parseHex(accent).map((channel, index) => channel * part + parseHex(on)[index]! * (1 - part)))
    let part = 0.26
    while (part > 0.1 && under.some(each => ratio(get('--ui-ink-2', scheme), laid(part, each)) < 4.6)) part -= 0.02
    set('--ui-text-selection', scheme, `color-mix(in srgb, ${accent} ${Math.round(part * 100)}%, transparent)`)

    // The primary Button carries the colour exactly as the sheet names it; only its text adapts. A
    // near-black Button would vanish on a dark ground, so there it turns light.
    const vanishes = dark && ratio(button, get('--ui-bg', scheme)) < 1.6
    const fill = vanishes ? at(hexToOklch(button), { l: 0.93, c: Math.min(hexToOklch(button).c, 0.02) }) : button
    set('--ui-primary', scheme, fill)
    set('--ui-on-primary', scheme, textOn(fill, deep))
    set('--ui-primary-hover', scheme, away(fill, get('--ui-on-primary', scheme), 0.05))
    set('--ui-primary-active', scheme, away(fill, get('--ui-on-primary', scheme), 0.1))

    // The one that is on in a control: where the look says it in the colour of the primary Button, so does the brand,
    // unless that would not be seen on a card.
    if (readTokens(baseCss).get('--ui-current')?.includes('--ui-primary')) {
      const full = ratio(fill, surface) >= 1.4
      set('--ui-current', scheme, get(full ? '--ui-primary' : '--ui-selected', scheme))
      set('--ui-on-current', scheme, get(full ? '--ui-on-primary' : '--ui-ink', scheme))
      set('--ui-on-current-count', scheme, get(full ? '--ui-on-primary' : '--ui-muted', scheme))
    }

    // Dark parts: the brand's own header when it is dark, else its hue at the look's depth.
    const chrome = from('--ui-chrome', scheme)
    const deepBrand = at(markLch, { l: Math.min(chrome.l, fleshy ? 0.24 : 0.36), c: Math.max(Math.min(chrome.c, markLch.c), Math.min(markLch.c, 0.09) * strength * (dark ? 0.35 : 1)) * tint })
    const own = nav && hexToOklch(nav).l < 0.5 && !dark && blend !== 'accent' ? nav : undefined
    set('--ui-chrome', scheme, own ?? deepBrand)
    set('--ui-on-chrome', scheme, at({ l: 0.97, c: 0.01, h: hue }, {}))

    // The sidebar follows the look: dark where it is dark there, or where the brand's header is.
    const lookNav = from('--ui-nav', scheme)
    const darkNav = lookNav.l < 0.45 && !dark ? true : own !== undefined && blend === 'brand'
    const navGround = !dark && darkNav ? get('--ui-chrome', scheme) : written.get('--ui-nav') === 'var(--ui-bg)' ? get('--ui-bg', scheme) : at(lookNav, { h: hue, c: Math.min(lookNav.c, 0.05) * tint })
    const lightInk = dark || darkNav
    // Whose colours the marks on it have by day: `repair` measures them there.
    if (!dark) base.set('--ui-nav-scheme', darkNav ? 'dark' : 'inherit').set('--ui-chrome-scheme', 'dark')
    set('--ui-nav', scheme, navGround)
    set('--ui-on-nav', scheme, lightInk ? at({ l: 0.9, c: 0.015, h: hue }, {}) : get('--ui-ink-2', scheme))
    set('--ui-nav-muted', scheme, standOff(lightInk ? at({ l: 0.75, c: 0.02, h: hue }, {}) : get('--ui-muted', scheme), [navGround], 4.5, lightInk ? 'dark' : 'light')!)
    set('--ui-nav-hover', scheme, at(hexToOklch(navGround), { l: hexToOklch(navGround).l + (lightInk ? 0.08 : -0.04) }))
    set('--ui-on-nav-hover', scheme, lightInk ? '#ffffff' : get('--ui-ink', scheme))
    if (unplated) {
      set('--ui-on-nav-current', scheme, standOff(accent, [navGround], 4.5, lightInk ? 'dark' : 'light')!)
    } else {
      // On a coloured ground the current place is the second brand colour, or the first when it shows there.
      const lookMarks = from('--ui-nav-current', scheme).c > 0.09 || darkNav
      const marker = [secondary === mark ? primary : secondary, mark, primary].find(colour => colour !== undefined && chromatic(colour) && ratio(colour, navGround) >= 1.8)
      const current = whitePlate && !lookMarks ? toHex(resolve(base, '--ui-nav-current', scheme)) : lookMarks && marker ? marker : lookMarks && lightInk ? '#ffffff' : get('--ui-accent-soft', scheme)
      set('--ui-nav-current', scheme, current)
      set('--ui-on-nav-current', scheme, current === get('--ui-accent-soft', scheme) ? get('--ui-on-accent-soft', scheme) : textOn(current, deep))
    }
    set('--ui-nav-line', scheme, darkNav ? navGround : get('--ui-divider', scheme))
    set('--ui-nav-focus', scheme, lightInk ? '#ffffff' : get('--ui-focus', scheme))
    set('--ui-nav-count', scheme, at(hexToOklch(navGround), { l: hexToOklch(navGround).l + (lightInk ? 0.12 : -0.06) }))
    set('--ui-on-nav-count', scheme, lightInk ? '#ffffff' : get('--ui-ink-2', scheme))

    // In progress: the brand's mark, unless its hue already says failed, due or done; then blue.
    const taken = [27, 65, 105, 150].some(state => hueDistance(markLch.h, state) <= 25) && chromatic(mark)
    const info = (name: string): string => toHex(resolve(defaults, name, scheme))
    set('--ui-info', scheme, taken ? info('--ui-info') : accent)
    // The mark first, then the look's order; its first colour would be the look's own accent.
    set('--ui-chart-1', scheme, get('--ui-chart', scheme))
    for (const slot of [2, 3, 4, 5, 6]) set(`--ui-chart-${slot}`, scheme, toHex(resolve(base, `--ui-chart-${slot}`, scheme)))
  }
  // A stripe the look gives its tables takes the brand's hue. What names another token follows by itself.
  if (written.get('--ui-table-stripe')?.includes('#')) for (const scheme of schemes) set('--ui-table-stripe', scheme, at(from('--ui-table-stripe', scheme), { h: hue, c: Math.min(from('--ui-table-stripe', scheme).c, 0.05) * tint }))
  // What a person writes has the look's pen, and a face without a picture its grey, in the brand's hue.
  if (written.get('--ui-field-ink') === 'var(--ui-accent)') for (const scheme of schemes) set('--ui-field-ink', scheme, get('--ui-accent', scheme))
  if (written.get('--ui-avatar-ground')?.includes('#')) for (const scheme of schemes) set('--ui-avatar-ground', scheme, at(from('--ui-avatar-ground', scheme), { h: hue, c: Math.min(from('--ui-avatar-ground', scheme).c, 0.05) * tint }))
  repair(tokens, base)

  for (const [name, colour] of Object.entries(brand.colours)) {
    if (name === 'primary' && get('--ui-accent', 'light') !== mark && mark === primary) notes.push(`${primary} is ${ratio(primary, get('--ui-bg', 'light')).toFixed(1)}:1 on the page, too faint for text (4.5:1). Links use ${get('--ui-accent', 'light')}, the same hue at another lightness; ${button === primary ? 'the primary Button and ' : ''}large marks keep the original.`)
    if (name === 'secondary' && ![...tokens.values()].some(value => value.light === colour || value.dark === colour)) notes.push(`The secondary ${colour} has no place in this look; keep it for the logo and for pictures.`)
  }
  if (get('--ui-on-primary', 'light') !== '#ffffff' && button === primary && ratio('#ffffff', primary) < 4.5) notes.push(`White on ${primary} is ${ratio('#ffffff', primary).toFixed(1)}:1, so the primary Button carries dark text (${ratio(get('--ui-on-primary', 'light'), primary).toFixed(1)}:1), even where the brand's own material sets it in white.`)

  // How the look draws (its tables, cards, tabs and Buttons, the drawing, how it moves) comes along as written: in the brand's
  // colours where it names another token, and without the look's own hexes. It wins only where nothing was worked out.
  const plain = shapes(brand, base, blend, notes)
  for (const [name, value] of written) if (!tokens.has(name) && !plain.has(name) && !value.replace(/url\("[^"]*"\)/g, '').includes('#')) plain.set(name, value)
  for (const name of ['--ui-nav-current', '--ui-nav-line']) if (written.get(name) === 'transparent') plain.set(name, 'transparent')
  // Its bar is dark by day whatever the look's is, and its navigation where that was worked out so.
  for (const name of ['--ui-nav-scheme', '--ui-chrome-scheme']) plain.set(name, base.get(name)!)
  return { tokens, plain, notes }
}

/** Measures every pair the pieces paint and moves the text side of a failing one; throws when a pair cannot be met. */
function repair(tokens: Derived['tokens'], base: Map<string, string>): void {
  const all = (): Map<string, string> => new Map([...base, ...[...tokens].map(([name, value]): [string, string] => [name, `light-dark(${value.light}, ${value.dark})`])])
  for (let round = 0; round < 8; round += 1) {
    let failed = 0
    for (const scheme of schemes) for (const name of new Set(pairs.map(pair => pair.fg))) {
      // What is mixed with transparent (a track, a skeleton) is seen by construction, and a ground
      // that must stay quiet (max) is no text to push away; the gate in derive.ts still measures both.
      const now = all()
      // On a ground that is written on in night colours by day too, those answer for both grounds.
      const own = pairs.filter(pair => pair.fg === name && pair.max === undefined).flatMap(pair => schemes.filter(theme => (pair.scheme ?? theme) === theme && inkScheme(now, pair, theme) === scheme).map(theme => ({ ...pair, theme })))
      if (own.length === 0 || now.get(name)!.includes('transparent')) continue
      const grounds = own.map(pair => ({ hex: toHex(resolve(now, pair.bg, pair.theme, resolve(now, pair.under ?? '--ui-surface', pair.theme))), min: pair.min }))
      const value = toHex(resolve(now, name, scheme))
      if (grounds.every(({ hex, min }) => ratio(value, hex) >= min)) continue
      failed += 1
      const min = Math.max(...grounds.map(each => each.min))
      // Text on light grounds darkens whatever the theme is (a light Button in a dark theme).
      const lightGrounds = grounds.reduce((sum, { hex }) => sum + hexToOklch(hex).l, 0) / grounds.length > 0.6
      const fixed = standOff(value, grounds.map(each => each.hex), min + 0.02, lightGrounds ? 'light' : 'dark')
      if (fixed === undefined) throw new Error(`${name} (${scheme}) cannot reach ${min}:1 on ${grounds.map(each => each.hex).join(', ')}`)
      const before = tokens.get(name) ?? { light: toHex(resolve(now, name, 'light')), dark: toHex(resolve(now, name, 'dark')) }
      tokens.set(name, { ...before, [scheme]: fixed })
    }
    if (failed === 0) return
  }
  throw new Error('the pairs do not settle: two of the brand\'s colours pull one token both ways')
}

/** Radii, lines, shadows and faces. */
function shapes(brand: Brand, base: Map<string, string>, blend: Blend, notes: string[]): Map<string, string> {
  const out = new Map<string, string>()
  const px = (name: string): number => {
    const value = base.get(name)!
    const reference = /^var\((--[\w-]+)\)$/.exec(value)
    return reference ? px(reference[1]!) : parseFloat(value)
  }
  const shape = brand.shape ?? {}
  const mix = (look: number, own: number | undefined): number => {
    if (own === undefined || blend === 'accent') return look
    if (blend === 'brand' || own >= 100 || look >= 100) return own
    return Math.round((look + own) / 2)
  }
  const wished = blend === 'brand' ? shape.control ?? 0 : 0
  const control = Math.min(mix(px('--ui-radius-control'), shape.control ?? (shape.button !== undefined && shape.button < 100 ? shape.button : undefined)), 20)
  const card = Math.min(mix(px('--ui-radius-card'), shape.card), 28)
  const button = mix(px('--ui-radius-button'), shape.button)
  if (wished > 20) notes.push(`Fields as round as the brand's (${wished}px) cut into what is typed: they stop at 20px. Buttons can be pills.`)
  if (blend === 'brand' && (shape.card ?? 0) > 28) notes.push(`Cards as round as the brand's (${shape.card}px) cut into tables: they stop at 28px.`)
  // The colours alone: small corners stay as the look has them, like the others.
  out.set('--ui-radius-sm', blend === 'accent' ? base.get('--ui-radius-sm')! : `${Math.min(Math.round(control * 0.6), 10)}px`)
  out.set('--ui-radius-control', `${control}px`)
  out.set('--ui-radius-button', button >= 100 ? 'var(--ui-radius-pill)' : button === control ? 'var(--ui-radius-control)' : `${button}px`)
  out.set('--ui-radius-card', `${card}px`)
  out.set('--ui-border-width', `${blend === 'accent' ? px('--ui-border-width') : (shape.line ?? px('--ui-border-width'))}px`)
  const shadows = { none: ['none', '0 2px 8px rgb(0 0 0 / 0.12)', '0 12px 32px rgb(0 0 0 / 0.24)'], soft: ['0 1px 2px rgb(0 0 0 / 0.05), 0 4px 12px rgb(0 0 0 / 0.05)', '0 6px 18px rgb(0 0 0 / 0.12)', '0 16px 44px rgb(0 0 0 / 0.22)'], strong: ['0 2px 6px rgb(0 0 0 / 0.12)', '0 8px 24px rgb(0 0 0 / 0.20)', '0 20px 56px rgb(0 0 0 / 0.32)'] }
  const own = blend === 'accent' || shape.shadow === undefined ? undefined : shadows[shape.shadow]
  for (const [index, size] of ['sm', 'md', 'lg'].entries()) out.set(`--ui-shadow-${size}`, own?.[index] ?? base.get(`--ui-shadow-${size}`)!)

  const { display, body } = brand.type ?? {}
  const faces = blend !== 'accent'
  // Where the brand names no face, the look's own stay: its fonts file comes along.
  out.set('--ui-font-sans', body && faces ? stack(body) : base.get('--ui-font-sans')!)
  out.set('--ui-font-mono', base.get('--ui-font-mono')!)
  out.set('--ui-font-display', display && faces ? stack(display) : base.get('--ui-font-display')!)
  const weight = display?.weight !== undefined && faces ? Math.min(Math.max(display.weight, 400), 800) : base.get('--ui-weight-display')!
  out.set('--ui-weight-display', String(weight))
  if (display?.weight !== undefined && faces && display.weight !== weight) notes.push(`Headings weigh ${weight}, not ${display.weight}: between 400 and 800 they are read at every size.`)
  if (display && faces) out.set('--ui-font-headline', 'var(--ui-font-display)')
  for (const name of ['--ui-tracking-display', '--ui-text-xl', '--ui-text-2xl', '--ui-text-3xl']) out.set(name, base.get(name)!)
  if ((display || body) && !faces) notes.push(`The brand's faces (${[...new Set([display?.family, body?.family].filter(Boolean))].join(', ')}) are not in this blend; "balanced" brings them in.`)
  if (body?.category === 'mono' || body?.category === 'condensed') notes.push(`${body.family} is hard to read in tables and forms; consider it for headings only and a plain sans for text.`)
  return out
}

export function presetCss(brand: Brand, look: string, blend: Blend, derived: Derived): string {
  const lines = [...derived.tokens].map(([name, { light, dark }]) => `  ${name}: light-dark(${light}, ${dark});`)
  const plain = [...derived.plain].map(([name, value]) => `  ${name}: ${value};`)
  return `/*
 * preset: ${brand.name}. Derived by scripts/brand from the brand sheet, blended with the look "${look}"
 * (${blend}). Tokens only (D6). Change brand.json and derive again rather than editing colours here:
 * the contrast of every pair was solved for these values. The look's faces are in ui/fonts/${look}.css.
 */
:root {
  --ui-preset: "${brand.name}";

${lines.join('\n')}

${plain.join('\n')}
}
`
}
