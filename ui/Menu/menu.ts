// What stands in a menu, and the two rules that need no page: which entry typed letters mean, and
// whether the pointer is on its way to the menu beside it.
import type { RouteLocationRaw } from 'vue-router'
import type { IconName } from '../Icon/icons'
import { fold } from '../listbox'
import type { Keys } from '../shortcuts'

export interface MenuItem {
  /** The text; '-' draws a line between two items. */
  label: string
  icon?: IconName | undefined
  /** A second line: what it does, or on a disabled item why it cannot be done now. */
  hint?: string | undefined
  /** Its shortcut, at the end of the row. The key itself is registered with `useShortcuts`. */
  keys?: Keys | undefined
  /** At the end of the row: a count, or what is set now. */
  detail?: string | number | undefined
  /** Destroys something: red, and apart from the others. */
  danger?: boolean | undefined
  disabled?: boolean | undefined
  /** The livewire call name, rendered as data-action (D23). */
  action?: string | undefined
  to?: RouteLocationRaw | undefined
  run?: (() => void) | undefined
  /** Something that is on or off: it has a tick, and the menu stays open when it is pressed. */
  checked?: boolean | undefined
  /** More entries behind this one: beside it, or on a phone in its place. One level. */
  items?: readonly MenuEntry[] | undefined
}

export interface MenuGroup {
  /** Stands above the items. Without it only the lines set them apart. */
  heading?: string | undefined
  /** One of its items is `checked` at a time: choosing another closes the menu. */
  single?: boolean | undefined
  items: readonly MenuItem[]
}

export type MenuEntry = MenuItem | MenuGroup

/** Items without a line between them. */
export interface MenuSection {
  heading: string | undefined
  single: boolean
  items: MenuItem[]
}

/** The parts between the lines: a group is one, `-` ends one, and what destroys something never stands with the rest, only among the values of one choice. */
export function sectionsOf(entries: readonly MenuEntry[]): MenuSection[] {
  const sections: MenuSection[] = []
  let current: MenuSection | undefined
  const add = (item: MenuItem, heading?: string): void => {
    if (current && (item.danger === true) !== (current.items.at(-1)!.danger === true)) current = undefined
    if (!current) sections.push(current = { heading, single: false, items: [] })
    current.items.push(item)
  }
  for (const entry of entries) {
    if ('label' in entry) {
      // A folder may be called so: what leads somewhere or does something is no line.
      if (entry.label === '-' && !entry.to && !entry.run && !entry.action && !entry.items) current = undefined
      else add(entry)
      continue
    }
    current = undefined
    if (entry.single) sections.push({ heading: entry.heading, single: true, items: [...entry.items] })
    else entry.items.forEach((item, nth) => add(item, nth === 0 ? entry.heading : undefined))
    current = undefined
  }
  return sections.filter(({ items }) => items.length > 0)
}

/**
 * The entry that typed letters mean, from the one at `from` on and round again, or -1. A word looks
 * at the current one first; one letter pressed again and again goes from one to the next. Where no
 * entry begins with them, a word in it may: "cran" is "2604 Crane rails".
 */
export function typedEntry(labels: readonly string[], typed: string, from: number): number {
  const text = fold(typed)
  const again = text.length > 0 && [...text].every((letter) => letter === text[0])
  const wanted = again ? text[0]! : text
  // Without a current one, `from` is before the first.
  const start = Math.max(again ? from + 1 : from, 0)
  if (wanted === '') return -1
  const around = labels.map((_, step) => (start + step) % labels.length)
  const begins = (index: number): boolean => fold(labels[index]!).startsWith(wanted)
  const hasWord = (index: number): boolean => fold(labels[index]!).split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(wanted))
  return around.find(begins) ?? around.find(hasWord) ?? -1
}

export interface Point { x: number; y: number }

/** Px a hand may be off the straight way. */
const slack = 6

/**
 * The pointer left a row at `from` and is on the way to the box beside it: inside the triangle from
 * there to the near corners of the box. What lies under it on that way is only crossed.
 */
export function towards(from: Point, now: Point, box: { left: number; right: number; top: number; bottom: number }): boolean {
  const edge = box.left + box.right > 2 * from.x ? box.left : box.right
  const way = edge - from.x
  const done = way === 0 ? 1 : (now.x - from.x) / way
  if (done < 0 || done > 1) return done > 1
  const above = from.y + done * (box.top - from.y)
  const below = from.y + done * (box.bottom - from.y)
  return now.y >= above - slack && now.y <= below + slack
}
