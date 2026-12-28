// Turns what the browser saw on a page into a draft brand sheet: counts, never taste. The agent
// looks at the screenshots and corrects the roles (workbooks/derive-brand/stages/02-roles).
import type { Brand, Face } from './brand'
import { distance, hexToOklch } from './oklch'

/** One page as `extract.ts` reads it in the browser: colours as #rrggbb with their weight. */
export interface Seen {
  grounds: { hex: string; area: number }[]
  texts: { hex: string; size: number }[]
  buttons: { hex: string; text: string; radius: number; height: number; label: string }[]
  links: string[]
  marks: string[]
  headers: string[]
  headings: { stack: string; weight: number; size: number }[]
  bodies: { stack: string; size: number }[]
  controls: number[]
  cards: { radius: number; shadow: boolean; line: number }[]
  variables: Record<string, string>
}

export interface Candidate { hex: string; weight: number; seen: string[] }

const add = (list: Candidate[], hex: string, weight: number, where: string): void => {
  const near = list.find(each => distance(each.hex, hex) < 0.035)
  if (near) {
    near.weight += weight
    if (!near.seen.includes(where)) near.seen.push(where)
  } else list.push({ hex, weight, seen: [where] })
}
const median = (values: readonly number[]): number | undefined => values.length === 0 ? undefined : [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

export function face(stack: string, weight?: number): Face | undefined {
  const names = stack.split(',').map(name => name.trim().replace(/^["']|["']$/g, ''))
  const family = names[0]
  // A system stack is no brand face.
  if (!family || /^(-apple-system|system-ui|blinkmacsystemfont|ui-|segoe ui$|arial$|helvetica( neue)?$|roboto$|times|georgia$|sans-serif$|serif$|monospace$)/i.test(family)) return undefined
  const last = names[names.length - 1]!.toLowerCase()
  const category: Face['category'] = /mono|code|courier/i.test(family) ? 'mono' : /condensed|narrow|compressed|oswald|bebas|barlow semi/i.test(family) ? 'condensed' : /round|nunito|quicksand|varela|comfortaa|fredoka/i.test(family) ? 'rounded'
    : last === 'serif' || /(?<!sans[- ]?)serif|garamond|playfair|merriweather|lora|tiempos|georgia|bodoni|didot|caslon/i.test(family) ? 'serif' : 'sans'
  return { family, category, ...(weight === undefined ? {} : { weight }) }
}

/** The chromatic colours of the page, strongest first: a Button and a named variable say more than an area. */
export function candidates(seen: Seen): Candidate[] {
  const out: Candidate[] = []
  const chromatic = (hex: string): boolean => hexToOklch(hex).c >= 0.04
  for (const { hex } of seen.buttons) if (chromatic(hex)) add(out, hex, 6, 'button')
  for (const hex of seen.marks) if (chromatic(hex)) add(out, hex, 4, 'logo')
  for (const hex of seen.headers) if (chromatic(hex)) add(out, hex, 4, 'header')
  for (const hex of seen.links) if (chromatic(hex)) add(out, hex, 0.5, 'link')
  for (const [name, hex] of Object.entries(seen.variables)) if (chromatic(hex) && /primary|brand|accent|main|corporate/i.test(name)) add(out, hex, 5, name)
  const total = seen.grounds.reduce((sum, { area }) => sum + area, 0) || 1
  for (const { hex, area } of seen.grounds) if (chromatic(hex)) add(out, hex, (area / total) * 20, 'area')
  return out.map(each => ({ ...each, weight: Math.round(each.weight * 10) / 10 })).sort((a, b) => b.weight - a.weight)
}

export function draft(name: string, source: string, seen: Seen): Brand {
  const found = candidates(seen)
  const buttons = new Map<string, number>()
  for (const { hex } of seen.buttons) buttons.set(hex, (buttons.get(hex) ?? 0) + 1)
  const inkByWeight = [...seen.texts].sort((a, b) => b.size - a.size).find(({ hex }) => hexToOklch(hex).l < 0.45)?.hex
  const ground = [...seen.grounds].sort((a, b) => b.area - a.area).find(({ hex }) => hexToOklch(hex).l > 0.88)?.hex
  const primary = found[0]?.hex ?? [...buttons].sort((a, b) => b[1] - a[1])[0]?.[0] ?? inkByWeight ?? '#18181b'
  const second = found.slice(1).find(each => distance(each.hex, primary) > 0.12 && each.weight >= 4)?.hex
  const header = seen.headers.find(hex => hexToOklch(hex).l < 0.5)
  const heading = [...seen.headings].sort((a, b) => b.size - a.size)[0]
  const body = [...seen.bodies].sort((a, b) => b.size - a.size)[0]
  const display = heading && face(heading.stack, heading.weight)
  const text = body && face(body.stack)
  // A radius of half the height is a pill, whatever number the site wrote.
  const button = median(seen.buttons.map(each => (each.radius >= each.height / 2 - 1 && each.radius > 8 ? 999 : each.radius)))
  const control = median(seen.controls)
  const card = median(seen.cards.map(each => each.radius))
  const lines = seen.cards.filter(each => each.line >= 1)
  const shape: Brand['shape'] = {
    ...(button === undefined ? {} : { button: Math.round(button) }),
    ...(control === undefined ? {} : { control: Math.round(Math.min(control, 999)) }),
    ...(card === undefined ? {} : { card: Math.round(card), shadow: seen.cards.filter(each => each.shadow).length > seen.cards.length / 2 ? 'soft' as const : 'none' as const }),
    ...(lines.length > seen.cards.length / 2 ? { line: median(lines.map(each => each.line))! >= 2 ? 2 as const : 1 as const } : {}),
  }
  return {
    name,
    sources: [source],
    colours: {
      primary,
      ...(second ? { secondary: second } : {}),
      ...(inkByWeight && !/^#(0{6}|1a1a1a|111111|222222|333333)$/.test(inkByWeight) ? { ink: inkByWeight } : {}),
      ...(ground && ground !== '#ffffff' ? { ground } : {}),
      ...(header ? { nav: header } : {}),
    },
    ...(display || text ? { type: { ...(display ? { display } : {}), ...(text ? { body: text } : {}) } } : {}),
    shape,
  }
}
