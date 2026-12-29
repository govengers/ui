// The brand sheet: what a brand is, in the few facts an interface needs. `extract.ts` drafts it from
// a website, an agent writes it from a corporate identity document, a human confirms it, and
// `derive.ts` reads it. brand.md documents the fields.
import { hexToOklch, parseHex } from './oklch'

export interface Face {
  family: string
  category: 'sans' | 'serif' | 'rounded' | 'condensed' | 'mono'
  weight?: number
}

export interface Brand {
  /** A slug: the preset and its folder. */
  name: string
  /** Where the facts come from: URLs, file names and dates. */
  sources: string[]
  colours: {
    /** The colour people name when they think of the brand. */
    primary: string
    /** A second brand colour that marks things. Not a neutral. */
    secondary?: string
    /** The text colour, when the brand has one that is not black. */
    ink?: string
    /** The page ground, when it is not plain white. */
    ground?: string
    /** The ground of the header or navigation, when it is coloured or dark. */
    nav?: string
  }
  type?: { display?: Face; body?: Face }
  shape?: {
    /** Corner radii in px; 999 is a pill. */
    button?: number
    control?: number
    card?: number
    line?: 1 | 2
    shadow?: 'none' | 'soft' | 'strong'
  }
  /** Three adjectives, from the sheet or the human. */
  words?: string[]
  product?: string
  /** The human decided that the red brand colour carries the primary Button all the same. */
  redPrimary?: boolean
}

/** Every reason the sheet cannot be used, in sentences; empty when it can. */
export function problems(value: unknown): string[] {
  const out: string[] = []
  const brand = (value ?? {}) as Partial<Brand>
  if (!/^[a-z][a-z0-9-]*$/.test(brand.name ?? '')) out.push('name: a slug in lower case, letters, digits and hyphens')
  if (!Array.isArray(brand.sources) || brand.sources.length === 0) out.push('sources: at least one URL or file')
  const colours: Record<string, unknown> = { ...(brand.colours ?? {}) }
  if (colours['primary'] === undefined) out.push('colours.primary: missing')
  for (const [role, colour] of Object.entries(colours)) {
    if (!['primary', 'secondary', 'ink', 'ground', 'nav'].includes(role)) out.push(`colours.${role}: unknown role`)
    try { parseHex(String(colour)) } catch { out.push(`colours.${role}: "${String(colour)}" is not a #rrggbb colour`) }
  }
  if (out.length > 0) return out
  const { ground, ink } = brand.colours!
  if (ground && hexToOklch(ground).l < 0.88) out.push('colours.ground: too dark for the light theme\'s page; a dark header is `nav`')
  if (ink && hexToOklch(ink).l > 0.5) out.push('colours.ink: too light for text')
  for (const [key, face] of Object.entries(brand.type ?? {})) {
    if (!face?.family || /["';{}<>\\]/.test(face.family)) out.push(`type.${key}.family: a plain family name`)
    if (!['sans', 'serif', 'rounded', 'condensed', 'mono'].includes(face?.category ?? '')) out.push(`type.${key}.category: sans, serif, rounded, condensed or mono`)
    if (face?.weight !== undefined && !(face.weight >= 100 && face.weight <= 900)) out.push(`type.${key}.weight: 100 to 900`)
  }
  for (const key of ['button', 'control', 'card'] as const) {
    const radius = brand.shape?.[key]
    if (radius !== undefined && !(typeof radius === 'number' && radius >= 0)) out.push(`shape.${key}: a radius in px`)
  }
  return out
}

export function parseBrand(text: string): Brand {
  const value: unknown = JSON.parse(text)
  const found = problems(value)
  if (found.length > 0) throw new Error(`the brand sheet needs work:\n${found.map(line => `  ${line}`).join('\n')}`)
  return value as Brand
}
