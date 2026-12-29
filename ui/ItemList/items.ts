// What a row of an ItemList is, what a group is, and which row comes after which.
import type { RouteLocationRaw } from 'vue-router'
import type { IconName } from '../Icon/icons'

export interface ListItem {
  id: string
  /** What it is, as a person says it. Two lines at most. */
  title: string
  /** At the end of the first line: an amount, a time. */
  end?: string | undefined
  /** The second line: from whom, about what, what is happening. */
  text?: string | undefined
  /** At the end of the second line: until when, how many. */
  note?: string | undefined
  /** Colours the note when somebody has to see it. */
  tone?: 'warning' | 'danger' | undefined
  icon?: IconName | undefined
  /** `true` stands out, `false` steps back. Leave it out where nothing is read or unread. */
  unread?: boolean | undefined
  /** The row is a link then. */
  to?: RouteLocationRaw | undefined
  /** Nothing opens: the row can be gone to and is read out, only its action can be pressed. */
  still?: boolean | undefined
}

/** What pulling a row aside does, on a phone. Whoever cannot pull finds it in `action` or in what the row opens. */
export interface ItemPull {
  /** One word: "Done". */
  label: string
  icon: IconName
  /** `primary` is what one mostly does, `danger` cannot be undone. The right one is `primary` without it, the left one `neutral`. */
  tone?: 'primary' | 'neutral' | 'danger' | undefined
  /** Takes the row out of the list. A promise is waited for: the row comes back when it is still there then. */
  run: () => unknown
}
/** Mirrored where one reads from right to left. */
export interface ItemPulls { right?: ItemPull | undefined; left?: ItemPull | undefined }

export interface ItemGroup<Item extends ListItem = ListItem> {
  id: string
  label: string
  items: readonly Item[]
  /** How many there are when not all are here; without it their number, `false` shows none. */
  count?: number | false | undefined
  /** Its head folds it. */
  folds?: boolean | undefined
  /** What stands there without items; without it an empty group is not shown. */
  empty?: string | undefined
}

/**
 * Where to go on when one is done with or gone: the next in its group, else the one before it there,
 * for a group is worked through before the one below it; else the next at all. `groups` as they were
 * with it; `here` says which are still there.
 */
export function heirOf(gone: string, groups: readonly { items: readonly { id: string }[] }[], here: (id: string) => boolean): string | undefined {
  const near = (ids: readonly string[]): string | undefined => {
    const at = ids.indexOf(gone)
    return at < 0 ? undefined : [...ids.slice(at + 1), ...ids.slice(0, at).reverse()].find((id) => id !== gone && here(id))
  }
  const lists = groups.map(({ items }) => items.map(({ id }) => id))
  return near(lists.find((ids) => ids.includes(gone)) ?? []) ?? near(lists.flat())
}

/**
 * The new rows that would push something away: those with a row after them that was there before. What
 * is added at the end of the list disturbs nobody.
 */
export function pushing(now: readonly string[], known: ReadonlySet<string>): Set<string> {
  const last = Math.max(-1, ...now.flatMap((id, index) => (known.has(id) ? [index] : [])))
  return new Set(now.slice(0, Math.max(0, last)).filter((id) => !known.has(id)))
}
