// What FilterBar gives the pieces that stand in it: whether it is narrow, where their chips go, the
// second page of its sheet, and a place to say what they narrow the list by.
import { computed, inject, onScopeDispose, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue'

/** One page of the sheet: "Status". `tool`: what is done there changes no number of records. */
export interface FilterPage { id: string; name: string; tool?: boolean | undefined }

/** What a piece narrows the list by, in words, and how all of it goes at once. */
export interface Narrowing { words: () => readonly string[]; clear: () => void }

export interface FilterBarContext {
  /** Too narrow for its pieces side by side: each is a FilterRow in the sheet of the bar. */
  narrow: Readonly<Ref<boolean>>
  /** Where the FilterChips stand, once it is there. */
  chips: Readonly<Ref<HTMLElement | null>>
  /** The page the sheet shows, or null for its list of rows. */
  page: Readonly<Ref<FilterPage | null>>
  /** The sheet is open. */
  opened: Readonly<Ref<boolean>>
  /** Opens the sheet, at a page or at the list. */
  open: (page?: FilterPage) => void
  back: () => void
  /** Until the piece that called it is gone. Call it in `setup`. */
  join: (narrowing: Narrowing) => void
  /** How many records are left, in words: "38 customers". */
  found: Readonly<Ref<string | undefined>>
  /** That number belongs to the question before: its own is on the way. */
  old: Readonly<Ref<boolean>>
  /** What the list is in the order of. */
  order: Readonly<Ref<Order | null>>
  /** The keyboard goes to the button that opens the filters: what had it is gone. */
  focus: () => void
}

export const filterBarKey: InjectionKey<FilterBarContext> = Symbol('FilterBar')
/** The bar a piece stands in, or undefined. */
export const useFilterBar = (): FilterBarContext | undefined => inject(filterBarKey, undefined)

/** A column the list can be put in order by; a TableColumn is one. `'desc'`: the largest or the latest first. */
export interface OrderColumn {
  key: string
  label: string
  sortable?: boolean | 'desc' | undefined
  /** What the two ways round are called: `['Oldest first', 'Newest first']`. Without them "Ascending" and "Descending". */
  words?: readonly [ascending: string, descending: string] | undefined
}
export interface Order { key: string; direction: 'asc' | 'desc' }

export function useNarrowings(): { words: ComputedRef<string[]>; clear: () => void; join: FilterBarContext['join'] } {
  const all = ref<Narrowing[]>([])
  return {
    words: computed(() => all.value.flatMap((each) => [...each.words()])),
    clear: () => [...all.value].forEach((each) => each.clear()),
    join(narrowing) {
      all.value = [...all.value, narrowing]
      onScopeDispose(() => (all.value = all.value.filter((each) => each !== narrowing)))
    },
  }
}
