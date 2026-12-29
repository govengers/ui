// "Make it yours" on the page of a look: one colour, the corners and the heading face, on top of the
// preset. The answer is a block of tokens to copy. Every token that wears the look's leading colour
// takes the new hue; the colour itself stays exactly as it was picked, and the verdict says where it
// is too faint (scripts/contrast-core.ts, the gate of the shipped looks).
import { measureTokens, readTokens, resolve, type Measurement, type Scheme } from '../../../../scripts/contrast-core'
import { at, ratio, standOff, textOn } from '../../../../scripts/brand/preset'
import { hexToOklch, hueDistance, toHex } from '../../../../scripts/brand/oklch'

export interface Choice {
  /** #rrggbb */
  colour?: string | undefined
  /** The corner of a field in px. */
  radius?: number | undefined
  /** The look whose heading face it takes. */
  face?: string | undefined
}

const schemes: readonly Scheme[] = ['light', 'dark']
type Both = Record<Scheme, string>
/** What may wear the leading colour. States, the later chart colours and the paper never do. */
const candidates = [
  '--ui-chrome', '--ui-nav', '--ui-nav-hover', '--ui-nav-current', '--ui-nav-line', '--ui-nav-focus', '--ui-nav-count',
  '--ui-focus', '--ui-chart', '--ui-chart-1', '--ui-table-head', '--ui-header-ground', '--ui-link', '--ui-link-hover',
]
/** A tint of it, in a look whose accent is black: what is chosen there is a paler yellow, and goes along. */
const tints = ['--ui-selected', '--ui-on-accent-soft']
/** The text of a ground that may change with it. */
const textOf: Record<string, string> = { '--ui-nav-current': '--ui-on-nav-current', '--ui-nav-count': '--ui-on-nav-count' }

export const hexOf = (tokens: Map<string, string>, name: string, scheme: Scheme): string =>
  toHex(resolve(tokens, name, scheme, name === '--ui-surface' ? undefined : resolve(tokens, '--ui-surface', scheme)))

/** The hue of the look's own primary Button, when it has one. */
function buttonHue(tokens: Map<string, string>): number | undefined {
  if (!(tokens.get('--ui-primary') ?? '').includes('#')) return undefined
  const { c, h } = hexToOklch(hexOf(tokens, '--ui-primary', 'light'))
  return c >= 0.08 ? h : undefined
}
/** The one colour a person would name: the look's primary Button when it has a hue the accent has not, else the accent. */
export function leadingOf(tokens: Map<string, string>): '--ui-primary' | '--ui-accent' {
  const hue = buttonHue(tokens)
  const accent = hexToOklch(hexOf(tokens, '--ui-accent', 'light'))
  // Black has a hue as well, the 90 degrees of a yellow, and nobody sees it.
  return hue !== undefined && (accent.c < 0.05 || hueDistance(hue, accent.h) > 25) ? '--ui-primary' : '--ui-accent'
}
/** Its Buttons are ink, whatever the accent is. */
export const inkButtons = (tokens: Map<string, string>): boolean => (tokens.get('--ui-primary') ?? '').includes('#') && buttonHue(tokens) === undefined

function recolour(tokens: Map<string, string>, colour: string): Map<string, Both> {
  const out = new Map<string, Both>()
  const set = (name: string, scheme: Scheme, value: string): void => { out.set(name, { ...(out.get(name) ?? { light: hexOf(tokens, name, 'light'), dark: hexOf(tokens, name, 'dark') }), [scheme]: value }) }
  const leading = leadingOf(tokens)
  const picked = hexToOklch(colour)
  for (const scheme of schemes) {
    const old = hexToOklch(hexOf(tokens, leading, scheme))
    const surface = hexOf(tokens, '--ui-surface', scheme)
    const grounds = [hexOf(tokens, '--ui-bg', scheme), surface, hexOf(tokens, '--ui-raised', scheme)]
    const away = (hex: string, on: string, by: number): string => { const own = hexToOklch(hex); return at(own, { l: own.l + (hexToOklch(on).l > own.l ? -by : by) }) }
    const deep = at(picked, { l: 0.18, c: Math.min(picked.c, 0.03) })

    if (leading === '--ui-accent') {
      // The dark theme needs its own lightness of the same colour, or it could not be read there.
      const accent = scheme === 'light' ? colour : standOff(colour, grounds, 4.5, 'dark') ?? colour
      const on = textOn(accent, deep)
      set('--ui-accent', scheme, accent)
      set('--ui-on-accent', scheme, on)
      set('--ui-accent-hover', scheme, away(accent, on, 0.06))
      // Words a look writes in it stand on grounds of their own as well: an area without a plate on the navigation, the
      // number on the plate of a tab, a link in the row under the pointer, a field the browser filled in, whose tint is mixed from the colour itself.
      for (const [name, ground] of [['--ui-on-nav-current', '--ui-nav'], ['--ui-field-ink', '--ui-field-autofill'], ['--ui-on-tab-count', '--ui-tab-ground'], ['--ui-link', '--ui-surface-2']] as const) {
        if (tokens.get(name) === 'var(--ui-accent)' && tokens.get(ground) !== 'transparent') set(name, scheme, standOff(accent, [...grounds, hexOf(new Map([...tokens, ['--ui-accent', accent]]), ground, scheme)], 4.52, scheme) ?? accent)
      }
      const soft = at(picked, scheme === 'dark' ? { l: 0.33, c: Math.min(picked.c, 0.07) } : { l: 0.925, c: Math.min(picked.c, 0.045) })
      set('--ui-accent-soft', scheme, soft)
      set('--ui-on-accent-soft', scheme, standOff(accent, [soft], 5, scheme) ?? on)
      // A chosen row: as much of the colour in the surface as it takes to be seen.
      const channels = (hex: string): number[] => [1, 3, 5].map((from) => parseInt(hex.slice(from, from + 2), 16))
      const mixed = (share: number): string => toHex(channels(accent).map((channel, index) => channel * share + channels(surface)[index]! * (1 - share)))
      const raised = hexOf(tokens, '--ui-raised', scheme)
      let share = 0.05
      while (share < 0.5 && (ratio(mixed(share), surface) < 1.18 || ratio(mixed(share), raised) < 1.06)) share += 0.01
      set('--ui-selected', scheme, mixed(share))
      // Under selected text: enough of it to be seen on every ground, and no more than the ink on it allows.
      if ((tokens.get('--ui-text-selection') ?? '').includes('var(--ui-accent)')) {
        const ink = hexOf(tokens, '--ui-ink', scheme)
        let part = 0.13
        while (part < 0.6 && grounds.some(ground => ratio(mixed(part), ground) < 1.17) && ratio(ink, mixed(part + 0.01)) >= 4.52) part += 0.01
        set('--ui-text-selection', scheme, mixed(part))
      }
    }
    // The colour itself, in both themes: words on it are all that has to be read.
    if (buttonHue(tokens) !== undefined) {
      const on = textOn(colour, deep)
      set('--ui-primary', scheme, colour)
      set('--ui-on-primary', scheme, on)
      set('--ui-primary-hover', scheme, away(colour, on, 0.05))
      set('--ui-primary-active', scheme, away(colour, on, 0.1))
    }
    for (const name of leading === '--ui-primary' ? [...candidates, ...tints] : candidates) {
      const raw = tokens.get(name) ?? ''
      // What names another token follows it by itself.
      if (!raw.includes('#') && !raw.includes('--ui-blue')) continue
      const own = hexToOklch(hexOf(tokens, name, scheme))
      if (own.c < 0.05 || hueDistance(own.h, old.h) > 25) continue
      let next = at(own, { h: picked.h, c: own.c * Math.min(1.25, picked.c / Math.max(old.c, 0.01)) })
      // Another hue of the same lightness is lighter or darker to the eye: the drawing on it stays 3:1.
      while (name === '--ui-chrome' && ratio(hexOf(new Map([...tokens, [name, next]]), '--ui-brand-mark', scheme), next) < 3) next = at(hexToOklch(next), { l: hexToOklch(next).l - 0.01 })
      const mark = name === '--ui-focus' || name.startsWith('--ui-chart')
      const words = name.startsWith('--ui-link')
      set(name, scheme, words ? standOff(next, [...grounds, hexOf(tokens, '--ui-surface-2', scheme)], 4.52, scheme) ?? next : mark ? standOff(next, [...grounds, hexOf(tokens, '--ui-surface-2', scheme)], 3, scheme) ?? next : next)
      const text = textOf[name]
      if (text) set(text, scheme, textOn(next, deep))
    }
    // The words of a ghost Button, in a look that writes them like its links: they stand on a chosen row as well, a
    // name that opens a row on the one under the pointer, and the Button on its own ground while it is touched.
    const now = new Map([...tokens, ...[...out].map(([name, both]): [string, string] => [name, both[scheme]])])
    for (const [name, link, on] of [['--ui-button-word', '--ui-link', ['--ui-selected', '--ui-surface-2']], ['--ui-button-word-hover', '--ui-link-hover', ['--ui-button-hover', '--ui-button-press']]] as const) {
      const word = hexOf(now, link, scheme)
      if (tokens.get(name) === `var(${link})`) set(name, scheme, standOff(word, [...grounds, ...on.map(ground => hexOf(now, ground, scheme))], 4.52, scheme) ?? word)
    }
  }
  return out
}

/** The same colour as near as possible, at a lightness at which text in it can be read on the look's light grounds. */
export function readable(tokens: Map<string, string>, colour: string): string {
  if (leadingOf(tokens) === '--ui-primary') return colour
  return standOff(colour, ['--ui-bg', '--ui-surface', '--ui-raised'].map((name) => hexOf(tokens, name, 'light')), 4.5, 'light') ?? colour
}

/** The colour nearest to the first one, lighter or darker, with which every pair passes: a proposal that fails again is none. */
export function nearest(first: string, passes: (colour: string) => boolean): string | undefined {
  if (passes(first)) return first
  const own = hexToOklch(first)
  for (let step = 1; step <= 80; step += 1) {
    for (const l of [own.l - step * 0.01, own.l + step * 0.01]) {
      const next = l > 0.05 && l < 0.99 ? at(own, { l }) : undefined
      if (next && passes(next)) return next
    }
  }
  return undefined
}

/** A ratio as a person reads it. One that fails never rounds up to what it needs: 4.46 is not "4.5, needs 4.5". */
export const ratioText = (ratio: number, min: number): string => (ratio < min && Number(ratio.toFixed(1)) >= min ? (Math.floor(ratio * 100) / 100).toFixed(2) : ratio.toFixed(1))

/** What a token comes down to: the name of another one is worth nothing beside the tokens of a different look. */
export function settled(tokens: ReadonlyMap<string, string>, name: string): string {
  const raw = tokens.get(name) ?? ''
  const other = /^var\((--[\w-]+)\)$/.exec(raw)
  return other ? settled(tokens, other[1]!) : raw
}

/** What somebody typed so far as a colour; three digits are one only once the field is left. */
export function typedColour(text: string, left: boolean): string | undefined {
  const hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(text.trim())?.[1]
  if (!hex || (hex.length === 3 && !left)) return undefined
  return `#${hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex}`.toLowerCase()
}

/** The tokens of a choice, in the order of the block. */
export function ownTokens(tokens: Map<string, string>, choice: Choice, faceTokens?: Map<string, string>): Map<string, string> {
  const out = new Map<string, string>()
  if (choice.colour !== undefined && choice.colour !== hexOf(tokens, leadingOf(tokens), 'light')) {
    for (const [name, { light, dark }] of recolour(tokens, choice.colour)) out.set(name, light === dark ? light : `light-dark(${light}, ${dark})`)
  }
  if (choice.radius !== undefined) {
    const { radius } = choice
    out.set('--ui-radius-sm', `${Math.min(Math.round(radius * 0.6), 10)}px`)
    out.set('--ui-radius-control', `${radius}px`)
    out.set('--ui-radius-card', `${Math.min(Math.round(radius * 1.6), 28)}px`)
    // A look with pills keeps them until its corners are square.
    if (radius === 0) out.set('--ui-radius-button', '0px')
    out.set('--ui-radius-badge', radius === 0 ? '0px' : 'var(--ui-radius-sm)')
  }
  if (faceTokens) for (const name of ['--ui-font-display', '--ui-weight-display', '--ui-tracking-display']) out.set(name, settled(faceTokens, name))
  return out
}

/** The block to copy. */
export const block = (own: Map<string, string>): string => (own.size === 0 ? '' : `:root {\n${[...own].map(([name, value]) => `  ${name}: ${value};`).join('\n')}\n}`)

export interface Verdict { measured: number; failing: Measurement[]; closest: Measurement | undefined }

export function verdict(css: string): Verdict {
  const all = measureTokens(readTokens(css))
  const text = all.filter(({ ok, min }) => ok && min === 4.5)
  return { measured: all.length, failing: all.filter(({ ok }) => !ok), closest: text.sort((a, b) => a.ratio - b.ratio)[0] }
}
