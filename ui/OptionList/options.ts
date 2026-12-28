// What Combobox, TokenField and ValuePicker share behind their open list: the rows of a given list or
// of a search on the server, of which only the newest answer counts, the active row, taking one, and
// making one that is not there yet. OptionList.vue draws it, OptionPanel.vue opens it.
import { computed, nextTick, onScopeDispose, ref, shallowReactive, shallowRef, useId, type ComputedRef, type Ref } from 'vue'
import { fold, grouped, matchOptions, moveActive, type ListOption } from '../listbox'

export type OptionValue = ListOption['value']

export interface OptionResult {
  options: ListOption[]
  /** How many records match in all, when the answer holds only the first of them. */
  total?: number | undefined
}

/** Answers the options for a text; '' asks for the first ones. Pass the signal on, a newer text aborts it. */
export type OptionSearch = (text: string, signal: AbortSignal) => Promise<OptionResult>
/** Makes the option that was typed and is not in the list, and answers it. What it throws is said in the list. */
export type OptionCreate = (text: string) => ListOption | Promise<ListOption>

export interface OptionSource {
  options?: readonly ListOption[] | undefined
  search?: OptionSearch | undefined
  create?: OptionCreate | undefined
  /** A first row that takes the value away: "Nobody". Its option has the value ''. */
  none?: string | undefined
  /** The options of chosen values that `options` does not hold. */
  selected?: ListOption | readonly ListOption[] | null | undefined
}

export interface OptionHooks {
  /** What is chosen now. */
  values: () => readonly OptionValue[]
  /** A row was taken: the piece says what that means, and whether the list closes. */
  take: (option: ListOption) => void
  /** Several can be chosen: in a long list the chosen ones stand on top when it opens. */
  several?: boolean | undefined
}

export interface OptionSection {
  /** `chosen`: put on top for this opening, and the row that takes the value away; a line sets them apart. */
  kind: 'chosen' | 'rest'
  name: string | undefined
  rows: { option: ListOption; index: number }[]
}

export interface OptionListState {
  /** Prefix of every id in the list. */
  id: string
  open: Ref<boolean>
  /** What the person typed; null while nothing is. */
  text: Ref<string | null>
  /** The text the rows belong to. */
  asked: Ref<string>
  rows: ComputedRef<ListOption[]>
  sections: ComputedRef<OptionSection[]>
  total: ComputedRef<number>
  state: Ref<'ready' | 'loading' | 'failed'>
  /** Why the list or the new option did not come. */
  failure: Ref<unknown>
  /** The text a last row offers to create, or null. */
  offered: ComputedRef<string | null>
  /** Whether anything can be created here at all. */
  offers: ComputedRef<boolean>
  creating: Ref<boolean>
  refused: Ref<unknown>
  /** The active row: an index of `rows`, or its length for the row that creates; -1 for none. */
  active: ComputedRef<number>
  activeId: ComputedRef<string | undefined>
  isChosen: (value: OptionValue) => boolean
  isEnabled: (index: number) => boolean
  optionId: (index: number) => string
  /** The option behind a value, wherever it was seen; a value nobody knows is shown as itself. */
  find: (value: OptionValue) => ListOption
  remember: (option: ListOption) => void
  /** Whole and settled: then a text that names one option can be told unique. */
  complete: ComputedRef<readonly ListOption[]>
  activate: (index: number, scroll?: boolean) => void
  show: (edge?: string) => void
  close: () => void
  /** The panel is off the screen: what it showed may go. */
  gone: () => void
  type: (text: string) => void
  retry: () => void
  take: (index: number) => void
  /** Arrow keys, Enter and Escape of the field the list belongs to; true when the key was the list's. */
  keydown: (event: KeyboardEvent) => boolean
}

/** Rows shown at once; the foot of the list asks to type for the rest. */
export const rowLimit = 50
/** Ms after the last key before the search asks. */
export const searchDelay = 150
/** Up to this many options are seen at a glance: no search field, no sheet on a phone, no reordering. */
export const fewOptions = 7

/** The rows of the list and everything that happens in it. `source` is the props of the piece. */
export function useOptions(source: OptionSource, hooks: OptionHooks): OptionListState {
  const id = useId()
  const open = ref(false)
  const text = ref<string | null>(null)
  const asked = ref('')
  const answer = shallowRef<OptionResult>({ options: [] })
  const state = ref<'ready' | 'loading' | 'failed'>('ready')
  const failure = shallowRef<unknown>()
  const creating = ref(false)
  const refused = shallowRef<unknown>()
  const seen = shallowReactive(new Map<OptionValue, ListOption>())
  /** What stood on top when the list opened: rows that jumped there under the pointer would be a trap. */
  const top = shallowRef<readonly OptionValue[]>([])
  const create = Symbol('create')
  /** By value, so rows that arrive above it do not move it. */
  const activeKey = ref<OptionValue | symbol | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined

  const given = computed<readonly ListOption[]>(() => (source.selected ? [source.selected].flat() as ListOption[] : []))
  const isChosen = (value: OptionValue): boolean => hooks.values().includes(value)
  const remember = (option: ListOption): void => void seen.set(option.value, option)
  function find(value: OptionValue): ListOption {
    const known = (option: ListOption): boolean => option.value === value
    return none.value.find(known) ?? source.options?.find(known) ?? given.value.find(known) ?? answer.value.options.find(known) ?? seen.get(value) ?? { value, label: String(value) }
  }

  const matched = computed<OptionResult>(() => (source.search ? answer.value : { options: matchOptions(source.options ?? [], asked.value) }))
  const total = computed(() => Math.max(matched.value.total ?? 0, matched.value.options.length))
  const none = computed<ListOption[]>(() => (source.none ? [{ value: '', label: source.none }] : []))
  const onTop = computed(() => [...matchOptions(none.value, asked.value), ...(asked.value === '' && state.value === 'ready' ? top.value.map(find) : [])])
  const sections = computed<OptionSection[]>(() => {
    const above = onTop.value
    const rest = matched.value.options.slice(0, rowLimit).filter((option) => !above.some(({ value }) => value === option.value))
    return [
      ...(above.length > 0 ? [{ kind: 'chosen' as const, name: undefined, rows: above.map((option, index) => ({ option, index })) }] : []),
      ...grouped(rest).map(({ name, rows: own }) => ({ kind: 'rest' as const, name, rows: own.map(({ option, index }) => ({ option, index: index + above.length })) })),
    ]
  })
  const rows = computed(() => sections.value.flatMap((section) => section.rows.map(({ option }) => option)))
  const offered = computed(() => {
    const wanted = asked.value
    if (!source.create || wanted === '' || state.value !== 'ready') return null
    const same = (option: ListOption): boolean => fold(option.label) === fold(wanted)
    return matched.value.options.some(same) || hooks.values().some((value) => same(find(value))) ? null : wanted
  })
  const offers = computed(() => source.create !== undefined)
  const complete = computed(() => (state.value === 'ready' && (!source.search || total.value <= matched.value.options.length) ? matched.value.options : []))

  const active = computed(() => (activeKey.value === create ? (offered.value === null ? -1 : rows.value.length) : rows.value.findIndex((option) => option.value === activeKey.value)))
  /** By value, not by place: `aria-activedescendant` must change when another option becomes the first one. */
  const optionId = (index: number): string => (index >= rows.value.length ? `${id}-create` : `${id}-option-${encodeURIComponent(rows.value[index]!.value)}`)
  const activeId = computed(() => (active.value < 0 ? undefined : optionId(active.value)))
  const isEnabled = (index: number): boolean => rows.value[index]?.disabled !== true
  const count = (): number => rows.value.length + (offered.value === null ? 0 : 1)

  function activate(index: number, scroll = true): void {
    activeKey.value = index < 0 ? null : index >= rows.value.length ? (offered.value === null ? null : create) : rows.value[index]!.value
    if (!scroll) return
    void nextTick(() => {
      // The first row brings its heading along.
      const row = activeId.value === undefined ? null : document.getElementById(activeId.value)
      ;(active.value === 0 ? row?.closest('[role="listbox"]')?.firstElementChild ?? row : row)?.scrollIntoView({ block: 'nearest' })
    })
  }

  function drop(): void {
    clearTimeout(timer)
    controller?.abort()
    controller = undefined
  }
  function reset(): void {
    drop()
    asked.value = ''
    answer.value = { options: [] }
    state.value = 'ready'
    failure.value = refused.value = undefined
    top.value = []
    activeKey.value = null
  }

  /** The rows are there: which one is active? `edge`: the arrow that opened the list, which starts at that end. */
  function settle(edge?: string): void {
    if (asked.value === '') {
      const known = new Set(['', ...(source.search ? answer.value.options : source.options ?? []).map(({ value }) => value)])
      const long = source.search !== undefined || (source.options?.length ?? 0) > fewOptions
      if (text.value === null || hooks.several) top.value = hooks.values().filter((value) => !known.has(value) || (hooks.several && long)).slice(0, rowLimit)
      const current = hooks.several ? -1 : rows.value.findIndex(({ value }) => isChosen(value))
      if (text.value === null && current >= 0 && isEnabled(current)) return activate(current)
    } else edge = 'ArrowDown'
    if (edge) activate(moveActive(-1, count(), edge, isEnabled) ?? -1)
  }

  function look(delay: number, edge?: string): void {
    drop()
    activeKey.value = null
    refused.value = undefined
    asked.value = (text.value ?? '').trim()
    if (!source.search) return settle(edge)
    state.value = 'loading'
    if (delay === 0) void ask(edge)
    else timer = setTimeout(() => void ask(edge), delay)
  }
  async function ask(edge?: string): Promise<void> {
    const own = new AbortController()
    controller = own
    try {
      const found = await source.search!(asked.value, own.signal)
      if (controller !== own) return
      answer.value = found
      state.value = 'ready'
      settle(edge)
    } catch (reason) {
      if (controller !== own) return
      answer.value = { options: [] }
      failure.value = reason
      state.value = 'failed'
    }
  }

  function show(edge?: string): void {
    if (open.value) return
    reset()
    open.value = true
    look(0, edge)
  }
  function close(): void {
    open.value = false
    text.value = null
    drop()
  }
  function type(typed: string): void {
    text.value = typed
    if (!open.value) reset()
    open.value = true
    look(searchDelay)
  }

  async function make(): Promise<void> {
    if (creating.value || offered.value === null) return
    creating.value = true
    refused.value = undefined
    try {
      const made = await source.create!(offered.value)
      remember(made)
      hooks.take(made)
    } catch (reason) {
      refused.value = reason
    } finally {
      creating.value = false
    }
  }
  function take(index: number): void {
    const option = rows.value[index]
    if (!option) return void make()
    if (option.disabled) return
    remember(option)
    hooks.take(option)
  }

  function keydown(event: KeyboardEvent): boolean {
    // 229: Safari ends a composition before it sends the Enter that confirmed it.
    if (event.isComposing || event.keyCode === 229) return true
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (event.shiftKey || event.ctrlKey || event.metaKey) return false // the caret's
      event.preventDefault()
      if (!open.value) show(event.key)
      else if (state.value === 'ready') activate(moveActive(active.value, count(), event.key, isEnabled) ?? -1)
      return true
    }
    if (!open.value) return false
    if (event.key === 'Enter') {
      event.preventDefault()
      if (state.value === 'failed') look(0)
      else if (state.value === 'ready' && active.value >= 0) take(active.value)
      // Nothing more to take: the next Enter is the form's.
      else if (state.value === 'ready' && hooks.several) close()
      return true
    }
    if (event.key === 'Escape') {
      // Cancelled, so a dialog around it stays for the next Escape.
      event.preventDefault()
      event.stopPropagation()
      close()
      return true
    }
    return false
  }

  onScopeDispose(drop)
  return {
    id, open, text, asked, rows, sections, total, state, failure, offered, offers, creating, refused, active, activeId, complete,
    isChosen, isEnabled, optionId, find, remember, activate, show, close, type, take, keydown,
    gone: () => { if (!open.value) reset() },
    retry: () => look(0),
  }
}
