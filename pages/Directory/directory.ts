// What a directory is made of, whatever it lists: customers with a picture of the place, members with a
// face. The page knows only this; customers.directory.ts says it for one kind of record.
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { DistinctValue, ListQuery, ListResponse, LiveTarget } from '@/api/runtime'

export type Translate = (key: string, values?: Record<string, unknown>) => string

/** One record, as somebody would describe it: what it looks like, its name, where it is, who to ask for. */
export interface Entry {
  name: string
  to: RouteLocationRaw
  /** A few words under the name: the town, the job. */
  line?: string | undefined
  /** Without one there are initials on a ground of their own. */
  picture?: string | null | undefined
  /** Who to ask for there, where the record is not a person itself. */
  person?: { name: string; picture?: string | null | undefined } | undefined
  /** The address a press on the letter writes to. */
  email?: string | undefined
  /** Only what somebody has to see; the normal case has none. With `to` it leads to what it speaks of. */
  sign?: { label: string; variant?: 'warning' | 'danger' | 'info' | undefined; to?: RouteLocationRaw | undefined } | undefined
}

export interface Definition<Item extends { id: string }, Query extends ListQuery, Counts extends object> {
  /** `data-page` of the page, and where its texts are in the messages: `customers.directory`. */
  page: string
  list: LiveTarget<Query, ListResponse<Item>>
  /** The name the list goes by for the page of a record, which leads back to it as it was left and on to the next one (`ui/way.ts`). */
  way?: string | undefined
  /** In the order of the groups. */
  sort: NonNullable<Query['sort']>
  /** The head a record stands under: `letterOf` its name, or a word (its team). */
  groupOf: (item: Item) => string
  /** The views over the list, each a value of one field; the first tab is all of them. */
  views?: { field: string; values: readonly string[]; label: (value: string, t: Translate) => string; counts: LiveTarget<Counts, DistinctValue[]> } | undefined
  /** The field with the day a record was added: a link may ask for a period of it, `?createdAt=thisMonth`. */
  added?: string | undefined
  /** The list of words a record carries: a link may ask for one of them, `?tags=priority`, as the page of a record does. */
  tagged?: string | undefined
  /** `place`: wide pictures. `face`: square ones, more in a row. */
  shape: 'place' | 'face'
  /** `view` is the tab one is in: a sign that says the same on every card there is none. */
  entry: (item: Item, t: Translate, locale: string, view?: string) => Entry
  /** The dialog that adds one: `v-model` opens it, `created` gives the new record. */
  create?: { action: string; dialog: Component } | undefined
}

/** Any record of any list: the page hands the rows only back to the functions beside their list. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DirectoryOf = Definition<any, ListQuery, any>
export const directoryOf = <Item extends { id: string }, Query extends ListQuery, Counts extends object>(definition: Definition<Item, Query, Counts>): DirectoryOf => definition as unknown as DirectoryOf

/** "Éclair" and "eclair" stand under E, "3 Raben" under #. */
export function letterOf(name: string, locale?: string): string {
  const first = name.trim().normalize('NFD').charAt(0).toLocaleUpperCase(locale).charAt(0)
  return /\p{L}/u.test(first) ? first : '#'
}

export interface Group<Item> { key: string; items: Item[] }
/** Groups in the order their first record comes in. */
export function grouped<Item>(items: readonly Item[], keyOf: (item: Item) => string): Group<Item>[] {
  const groups = new Map<string, Item[]>()
  for (const item of items) {
    const key = keyOf(item)
    const known = groups.get(key)
    if (known) known.push(item)
    else groups.set(key, [item])
  }
  return [...groups].map(([key, members]) => ({ key, items: members }))
}
