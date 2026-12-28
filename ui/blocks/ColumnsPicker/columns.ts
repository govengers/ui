// Which columns of a table are shown, and in which order. Kept is only what a person decided: a column that
// comes with the next version of the application is there for everybody the way its page wants it.
import { computed, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter } from 'vue'

export interface ColumnOption {
  key: string
  label: string
  /** Always shown: the name of the row. At the start it keeps its place there. */
  required?: boolean | undefined
  /** Off until somebody wants it. */
  optional?: boolean | undefined
  /** As on Table's columns. They hold until a person asks for the column. */
  hideOnPhone?: boolean | undefined
  from?: number | undefined
}

/** What a person decided. What is not in it is as the page wants it. */
export interface ColumnState {
  on: readonly string[]
  off: readonly string[]
  /** The columns from the first to the last, once one was moved. */
  order: readonly string[]
}
export const untouched: ColumnState = { on: [], off: [], order: [] }

/** Whether a column is wanted. Whether the table has room for it is the Table's to say. */
export function isOn(column: ColumnOption, state: ColumnState): boolean {
  if (column.required || state.on.includes(column.key)) return true
  return !state.off.includes(column.key) && !column.optional
}

/** All columns in the person's order. One that was not there when it was made stands behind the one it follows on the page. */
export function arranged<Column extends ColumnOption>(columns: readonly Column[], { order }: ColumnState): Column[] {
  const placed = order.flatMap((key) => columns.find((column) => column.key === key) ?? [])
  columns.forEach((column, at) => {
    if (placed.includes(column)) return
    const before = columns.slice(0, at).filter((other) => placed.includes(other)).at(-1)
    placed.splice(before ? placed.indexOf(before) + 1 : 0, 0, column)
  })
  const first = columns.slice(0, pinned(columns))
  return [...first, ...placed.filter((column) => !first.includes(column))]
}

/** How many columns at the start keep their place. */
export function pinned(columns: readonly ColumnOption[]): number {
  const free = columns.findIndex((column) => !column.required)
  return free < 0 ? columns.length : free
}

export function toggled(state: ColumnState, key: string, on: boolean): ColumnState {
  const without = (keys: readonly string[]): string[] => keys.filter((other) => other !== key)
  return { ...state, on: on ? [...without(state.on), key] : without(state.on), off: on ? without(state.off) : [...without(state.off), key] }
}

/** The column at another place, counted among all but itself. One the page does not offer now keeps its own, behind the one before it. */
export function moved(columns: readonly ColumnOption[], state: ColumnState, key: string, to: number): ColumnState {
  const keys = arranged(columns, state).map((column) => column.key).filter((other) => other !== key)
  keys.splice(to, 0, key)
  state.order.forEach((other, at) => {
    if (!keys.includes(other)) keys.splice(at === 0 ? 0 : keys.indexOf(state.order[at - 1]!) + 1, 0, other)
  })
  return { ...state, order: keys }
}

/** The columns for the Table. One a person asked for is there however narrow the table is, and so is one that cannot be ticked away. */
export function shownOf<Column extends ColumnOption>(columns: readonly Column[], state: ColumnState): Column[] {
  return arranged(columns, state).filter((column) => isOn(column, state)).map((column) => (column.required || state.on.includes(column.key) ? { ...column, hideOnPhone: undefined, from: undefined } : column))
}

/** What was kept; undefined for nothing, or nothing that can be read. */
export function parse(text: string | null | undefined): ColumnState | undefined {
  try {
    const kept = JSON.parse(text ?? 'null') as Partial<ColumnState> | null
    const keys = (value: unknown): string[] => (Array.isArray(value) ? value.filter((key): key is string => typeof key === 'string') : [])
    return kept && !Array.isArray(kept) && typeof kept === 'object' ? { on: keys(kept.on), off: keys(kept.off), order: keys(kept.order) } : undefined
  } catch {
    return undefined
  }
}

export interface ColumnChoice<Column extends ColumnOption = ColumnOption> {
  /** All, in the person's order. */
  all: ComputedRef<Column[]>
  /** For the Table. */
  shown: ComputedRef<Column[]>
  isOn: (key: string) => boolean
  set: (key: string, on: boolean) => void
  move: (key: string, to: number) => void
  /** It was asked for by hand, against the page or a narrow table: that is over, and it is again what it was before. False when it was not. */
  release: (key: string) => boolean
  /** How many at the start keep their place, whatever stands behind them. */
  pinned: ComputedRef<number>
  /** As the page wants it. */
  reset: () => void
  /** Puts back what Reset threw away, until something else is changed. */
  undo: ComputedRef<(() => void) | undefined>
  /** Something is not as the page wants it. */
  changed: ComputedRef<boolean>
}

/** localStorage, or none where there is none or the browser blocks it (its getter throws). */
function storage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/** The choice of the columns of one table. `storageKey` keeps it in this browser. */
export function useColumns<Column extends ColumnOption>(columns: MaybeRefOrGetter<readonly Column[]>, { storageKey }: { storageKey?: string } = {}): ColumnChoice<Column> {
  const given = computed(() => toValue(columns))
  const state = shallowRef<ColumnState>(untouched)
  const keysOf = (all: readonly ColumnOption[]): string => JSON.stringify(all.map(({ key }) => key))
  /** Asked for it stands there also where the table is too narrow for it. */
  const steps = ({ hideOnPhone, from }: ColumnOption): boolean => Boolean(hideOnPhone) || from !== undefined
  /** Back where it began by hand is as good as Reset. */
  const changed = computed(() => keysOf(arranged(given.value, state.value)) !== keysOf(arranged(given.value, untouched)) || given.value.some((column) => isOn(column, state.value) !== isOn(column, untouched) || (steps(column) && state.value.on.includes(column.key))))
  /** Something was decided about a column that the page does not offer now. */
  const elsewhere = computed(() => [...state.value.on, ...state.value.off].some((key) => !given.value.some((column) => column.key === key)))
  if (storageKey !== undefined) {
    // A storage that is blocked or full keeps the choice until the page is left.
    try { state.value = parse(storage()?.getItem(storageKey)) ?? untouched } catch { /* as above */ }
    watch(state, (now) => {
      try {
        if (changed.value || elsewhere.value) storage()?.setItem(storageKey, JSON.stringify(now))
        else storage()?.removeItem(storageKey)
      } catch { /* as above */ }
    })
  }
  const before = shallowRef<ColumnState>()
  /** Taken out by hand and asked for again since: on a phone only to have a look, the wide table shall not have it for that. */
  const denied = new Set<string>()
  function change(next: ColumnState): void {
    before.value = undefined
    state.value = next
  }
  return {
    all: computed(() => arranged(given.value, state.value)),
    shown: computed(() => shownOf(given.value, state.value)),
    isOn: (key) => given.value.some((column) => column.key === key && isOn(column, state.value)),
    set: (key, on) => {
      if (on && state.value.off.includes(key)) denied.add(key)
      change(toggled(state.value, key, on))
    },
    move: (key, to) => change(moved(given.value, state.value, key, to)),
    release: (key) => {
      const asked = state.value.on.includes(key)
      if (asked) change({ ...toggled(state.value, key, false), ...(!denied.delete(key) && { off: state.value.off }) })
      return asked
    },
    pinned: computed(() => pinned(given.value)),
    reset: () => {
      const now = state.value
      change(untouched)
      denied.clear()
      before.value = now
    },
    undo: computed(() => before.value && (() => change(before.value!))),
    changed,
  }
}
