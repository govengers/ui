// What Combobox, TokenField and ValuePicker share behind their open list: the rows of a given list or
// of a search on the server (search.ts), the active row, taking one, making one that is not there yet,
// and what becomes of a text somebody typed and left. OptionList.vue draws it, OptionPanel.vue opens it.
import { computed, nextTick, onScopeDispose, ref, shallowReactive, shallowRef, useId, type ComputedRef, type Ref } from 'vue'
import { fold, foldName, grouped, matchOptions, moveActive, type ListOption } from '../listbox'
import { useSearch } from './search'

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
  /** A row was taken: the piece says what that means, and whether the list closes. `pressed`: by a press on the row itself, not by a key in the text. */
  take: (option: ListOption, pressed: boolean) => void
  /** How the piece closes, when that is more than the list being gone: the focus goes back, an event is sent. */
  close?: (() => void) | undefined
  /** Several can be chosen: in a long list the chosen ones stand on top when it opens. */
  several?: boolean | undefined
  /** Of several: whether they do. Not where they stand right above the list, as tokens. */
  chosenFirst?: (() => boolean) | undefined
  /** New ones that are still being made, for a list that covers the field: they turn below the chosen ones. */
  coming?: (() => readonly string[]) | undefined
  /**
   * For several: Enter, Tab, or a comma or semicolon behind it (`mark`) took what is typed before the answer was
   * there. The word is yours, and the text free for the next one. With it a comma ends a word like Enter.
   */
  ahead?: ((word: string, mark?: string) => void) | undefined
  /** It stands open in a menu or on a page and is no panel of its own: Escape empties its search, and without one it is for what is around it. */
  standing?: boolean | undefined
}

/** What was typed and left without a choice; `why` is what kept the server from finding or making it. */
export interface LeftText { text: string; why?: unknown }

export interface OptionSection {
  /** `chosen`: put on top for this opening, and the row that takes the value away; a line sets them apart. */
  kind: 'chosen' | 'rest'
  name: string | undefined
  rows: { option: ListOption; index: number }[]
  /** Words that are no option yet. */
  coming?: readonly string[] | undefined
}

export interface OptionListState {
  /** Prefix of every id in the list. */
  id: string
  open: Ref<boolean>
  standing: boolean
  /** What the person typed; null while nothing is. */
  text: Ref<string | null>
  /** The field was left, and what was typed waits for the server. */
  waiting: ComputedRef<boolean>
  /** What is being typed and names nothing that is chosen: whoever sent it now would send the old value. */
  typed: ComputedRef<string | undefined>
  /** What was typed and left, and names nothing: it stays in the field, which says that it is not its value. */
  left: Ref<LeftText | null>
  /** The text the rows belong to. */
  asked: Ref<string>
  rows: ComputedRef<ListOption[]>
  sections: ComputedRef<OptionSection[]>
  total: ComputedRef<number>
  /** How many of them are drawn. */
  drawn: ComputedRef<number>
  state: Ref<'ready' | 'loading' | 'failed'>
  /** Why the list or the new option did not come. */
  failure: Ref<unknown>
  /** The text a last row offers to create, or null. */
  offered: ComputedRef<string | null>
  /** Whether anything can be created here at all. */
  offers: ComputedRef<boolean>
  creating: Ref<boolean>
  refused: Ref<unknown>
  /** What was refused while the next word was typed: the text is that word's, so the list says which it was, until it closes. */
  missed: Ref<LeftText | null>
  /** Enter was faster than the server: what it takes is still on its way. */
  deciding: ComputedRef<boolean>
  /** The active row: an index of `rows`, or its length for the row that creates; -1 for none. */
  active: ComputedRef<number>
  activeId: ComputedRef<string | undefined>
  isChosen: (value: OptionValue) => boolean
  isEnabled: (index: number) => boolean
  optionId: (index: number) => string
  /** The option behind a value, wherever it was seen; a value nobody knows is shown as itself. */
  find: (value: OptionValue) => ListOption
  /** What was `coming` is there: it stays where it turned. */
  arrived: (options: readonly ListOption[]) => void
  activate: (index: number, scroll?: boolean) => void
  show: (edge?: string) => void
  /** Closes it and drops what was typed. */
  close: () => void
  /**
   * The person went on to something else. A text that names one option takes it, `first`: a text that
   * finds something takes the first of it, as Tab does. While the answer is on its way that happens
   * when it comes: what a key does must not depend on how fast the server is. Else the text is `left`.
   */
  leave: (how?: Wanted) => void
  /** Another record stands here now: what a key or a creation has begun is not for that one. What is typed stays, as `left` where the field was left. */
  hold: () => void
  /** The panel is off the screen: what it showed may go. */
  gone: () => void
  type: (text: string) => void
  retry: () => void
  take: (index: number, pressed?: boolean) => void
  /** Arrow keys, Enter and Escape of the field the list belongs to; true when the key was the list's. */
  keydown: (event: KeyboardEvent) => boolean
}

/** What a text is to become once the rows are there. */
type Wanted = 'named' | 'first'

/** Rows shown at once; the foot of the list asks to type for the rest. */
export const rowLimit = 50
/** Rows Page up and Page down go on: what is seen at once, less the one to hold on to. */
export const pageRows = 6
/** Up to this many options are seen at a glance: no search field, no sheet on a phone, no reordering. */
export const fewOptions = 7

const isCalled = (name: string) => ({ label }: ListOption): boolean => foldName(label) === foldName(name)
/**
 * Whom a whole name means in an answer: the one option of that name that can be chosen. Null when it does
 * not say which: two have it, nobody of that name can be chosen, or another one may lie beyond the answer,
 * which puts this name first. Undefined when nobody has it.
 */
export function namedOption({ options, total = 0 }: OptionResult, name: string): ListOption | null | undefined {
  const same = options.filter(isCalled(name))
  if (same.length === 0) return undefined
  const free = same.filter(({ disabled }) => !disabled)
  return free.length === 1 && (total <= options.length || same.length < options.length) ? free[0]! : null
}
/** Whom a key takes for what is typed: the one it names, else the first row that can be chosen. The same before the rows are drawn and after. */
export function firstOption(answer: OptionResult, text: string): ListOption | null | undefined {
  const named = namedOption(answer, text)
  return named !== undefined ? named : grouped(answer.options.slice(0, rowLimit)).flatMap(({ rows }) => rows).find(({ option }) => !option.disabled)?.option
}

/** The rows of the list and everything that happens in it. `source` is the props of the piece. */
export function useOptions(source: OptionSource, hooks: OptionHooks): OptionListState {
  const id = useId()
  const open = ref(false)
  const text = ref<string | null>(null)
  const asked = ref('')
  const { answer, state, failure, ask, hurry, drop, clear } = useSearch()
  const creating = ref(false)
  const refused = shallowRef<unknown>()
  const missed = shallowRef<LeftText | null>(null)
  const seen = shallowReactive(new Map<OptionValue, ListOption>())
  /** What stood on top when the list opened: rows that jumped there under the pointer would be a trap. */
  const top = shallowRef<readonly OptionValue[]>([])
  const create = Symbol('create')
  /** By value, so rows that arrive above it do not move it. */
  const activeKey = ref<OptionValue | symbol | null>(null)
  const left = shallowRef<LeftText | null>(null)
  const waiting = computed(() => !open.value && text.value !== null)
  const typed = computed(() => {
    const word = open.value && !hooks.standing ? text.value?.trim() : undefined
    return word && !ownOf(word) ? word : undefined
  })
  /** What is chosen already and has this name. Of several it may be another one of that name that is meant. */
  function ownOf(name: string): ListOption | undefined {
    const own = hooks.values().map(find).find(isCalled(name))
    return hooks.several && matched.value.options.some((option) => isCalled(name)(option) && !isChosen(option.value)) ? undefined : own
  }
  /** A key was faster than the server: what it asked for. */
  const wanted = ref<Wanted>()
  const deciding = computed(() => wanted.value !== undefined)
  /** Counts up when somebody gives up on what is being made. */
  let turn = 0

  const given = computed<readonly ListOption[]>(() => (source.selected ? [source.selected].flat() as ListOption[] : []))
  const isChosen = (value: OptionValue): boolean => hooks.values().includes(value)
  const remember = (option: ListOption): void => void seen.set(option.value, option)
  function arrived(options: readonly ListOption[]): void {
    options.forEach(remember)
    if (open.value && (hooks.chosenFirst?.() ?? true)) top.value = [...new Set([...top.value, ...options.map(({ value }) => value)])]
  }
  function find(value: OptionValue): ListOption {
    const known = (option: ListOption): boolean => option.value === value
    const offered = source.options?.find(known)
    // The answer of the server before what the page knew earlier: somebody may have become unavailable.
    return none.value.find(known) ?? (source.search ? answer.value.options.find(known) ?? offered : offered) ?? given.value.find(known) ?? seen.get(value) ?? { value, label: String(value) }
  }

  const matched = computed<OptionResult>(() => (source.search ? answer.value : { options: matchOptions(source.options ?? [], asked.value) }))
  const total = computed(() => Math.max(matched.value.total ?? 0, matched.value.options.length))
  const drawn = computed(() => Math.min(matched.value.options.length, rowLimit))
  const none = computed<ListOption[]>(() => (source.none ? [{ value: '', label: source.none }] : []))
  const onTop = computed(() => [...matchOptions(none.value, asked.value), ...(asked.value === '' && state.value === 'ready' ? top.value.map(find) : [])])
  const sections = computed<OptionSection[]>(() => {
    const above = onTop.value
    const coming = asked.value === '' ? hooks.coming?.() ?? [] : []
    const rest = matched.value.options.slice(0, rowLimit).filter((option) => !above.some(({ value }) => value === option.value))
    return [
      ...(above.length + coming.length > 0 ? [{ kind: 'chosen' as const, name: undefined, rows: above.map((option, index) => ({ option, index })), coming }] : []),
      ...grouped(rest).map(({ name, rows: own }) => ({ kind: 'rest' as const, name, rows: own.map(({ option, index }) => ({ option, index: index + above.length })) })),
    ]
  })
  const rows = computed(() => sections.value.flatMap((section) => section.rows.map(({ option }) => option)))
  const offered = computed(() => {
    const typed = asked.value
    if (!source.create || typed === '' || state.value !== 'ready') return null
    const same = isCalled(typed)
    return matched.value.options.some(same) || hooks.values().some((value) => same(find(value))) ? null : typed
  })
  const offers = computed(() => source.create !== undefined)

  const active = computed(() => (activeKey.value === create ? (offered.value === null ? -1 : rows.value.length) : rows.value.findIndex((option) => option.value === activeKey.value)))
  /** By value, not by place: `aria-activedescendant` must change when another option becomes the first one. */
  const optionId = (index: number): string => {
    const value = rows.value[index]?.value
    // 1 and "1" are two values.
    return value === undefined ? `${id}-create` : `${id}-${typeof value === 'number' ? 'n' : 's'}-${encodeURIComponent(value)}`
  }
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

  /** Nothing that was begun is waited for any more. */
  function giveUp(): void {
    wanted.value = undefined
    turn++
    creating.value = false
  }
  function reset(): void {
    clear()
    giveUp()
    asked.value = ''
    refused.value = undefined
    missed.value = null
    top.value = []
    activeKey.value = null
  }

  /** The rows are there: which one is active? `edge`: the arrow that opened the list, which starts at that end. */
  function settle(edge?: string): void {
    if (asked.value === '') {
      const drawn = new Set(['', ...matched.value.options.slice(0, rowLimit).map(({ value }) => value)])
      const long = source.search !== undefined || (source.options?.length ?? 0) > fewOptions
      if (!hooks.several) {
        if (text.value === null) top.value = hooks.values().filter((value) => !drawn.has(value))
      } else if (hooks.chosenFirst?.() ?? true) top.value = hooks.values().filter((value) => long || !drawn.has(value)).slice(0, rowLimit)
      const current = hooks.several ? -1 : rows.value.findIndex(({ value }) => isChosen(value))
      if (text.value === null && current >= 0 && isEnabled(current)) return activate(current)
      // Of several, one that can still be added: Enter on a chosen one would take it away.
      const added = edge && hooks.several ? moveActive(-1, rows.value.length, edge, (index) => isEnabled(index) && !isChosen(rows.value[index]!.value)) ?? -1 : -1
      if (added >= 0) return activate(added)
    } else {
      // Whoever typed a whole name means it, wherever it stands, and nobody else when it cannot be chosen. Two of that name: the arrow says which.
      const named = namedOption(matched.value, asked.value)
      if (named !== undefined) return activate(rows.value.findIndex(({ value }) => value === named?.value))
      edge = 'ArrowDown'
    }
    if (edge) activate(moveActive(-1, count(), edge, isEnabled) ?? -1)
  }

  function look(pause: boolean, edge?: string): void {
    drop()
    activeKey.value = null
    refused.value = undefined
    asked.value = (text.value ?? '').trim()
    if (!source.search) return settle(edge)
    ask(source.search, asked.value, pause, () => {
      if (state.value === 'ready') settle(edge)
      const how = wanted.value
      wanted.value = undefined
      if (how) finish(how)
    })
  }

  function show(edge?: string): void {
    if (open.value) return
    // Somebody comes back to what they typed.
    if (left.value) return type(left.value.text)
    if (waiting.value) {
      wanted.value = undefined
      open.value = true
      return
    }
    reset()
    open.value = true
    look(false, edge)
  }
  function close(): void {
    open.value = false
    text.value = left.value = null
    giveUp()
    drop()
  }
  function type(typed: string): void {
    if (hooks.ahead && ended(typed)) return
    text.value = typed
    left.value = null
    giveUp()
    if (!open.value) reset()
    open.value = true
    look(true)
  }

  function leave(how: Wanted = 'named'): void {
    if (!open.value) return
    if (!text.value?.trim()) return close()
    open.value = false
    if (creating.value) return
    if (state.value === 'loading') {
      if (how === 'first' && hooks.ahead) return early()
      wanted.value = how
      hurry()
    } else finish(how)
  }
  /** A key was faster than the server. */
  function early(): void {
    if (!hooks.ahead) {
      wanted.value = 'first'
      return hurry()
    }
    const word = text.value!.trim()
    if (open.value) type('')
    else close()
    hooks.ahead(word)
  }
  /** A comma or semicolon ends the word before it, unless it goes on with a name: "Lindqvist, Dorothea". Heard from the text: a phone tells no key. */
  function ended(typed: string): boolean {
    const [, word, mark] = /^(.*\S)\s*([,;])$/.exec(typed) ?? []
    if (!word) return false
    if (state.value !== 'ready' || !open.value || asked.value !== word) {
      type('')
      hooks.ahead!(word, mark)
      return true
    }
    if (rows.value.some(({ label }) => fold(label).includes(fold(typed)))) return false
    if (active.value < 0) return takeOwn(word)
    take(active.value)
    return true
  }
  /** Of several, one that is chosen already and stands in no row, a free word: it is taken once more, and the piece shows where it is. */
  function takeOwn(word: string): boolean {
    const own = hooks.ahead && active.value < 0 ? ownOf(word) : undefined
    if (own) hooks.take(own, false)
    return own !== undefined
  }
  /** The rows for what was typed are there, or will not come. */
  function finish(how: Wanted): void {
    if (how === 'first' && active.value >= 0 && isEnabled(active.value)) return take(active.value)
    if (open.value) return
    const option = ownOf(text.value!) ?? (state.value === 'ready' ? namedOption(matched.value, text.value!) : undefined)
    if (option) {
      remember(option)
      hooks.take(option, false)
    } else stay(state.value === 'failed' ? failure.value : undefined)
  }
  function stay(why?: unknown): void {
    left.value = { text: text.value!.trim(), why }
    text.value = null
  }

  function hold(): void {
    giveUp()
    if (waiting.value) stay()
  }

  async function make(): Promise<void> {
    if (creating.value || offered.value === null) return
    creating.value = true
    refused.value = undefined
    if (missed.value?.text.split(', ').includes(offered.value)) missed.value = null
    const own = ++turn
    try {
      const made = await source.create!(offered.value)
      remember(made)
      // Escape while it was made: it is there now, and it is not chosen.
      if (own === turn) hooks.take(made, false)
    } catch (reason) {
      if (own !== turn) return
      if (open.value) refused.value = reason
      else stay(reason)
    } finally {
      if (own === turn) creating.value = false
    }
  }
  function take(index: number, pressed = false): void {
    if (index === rows.value.length) return void make()
    const option = rows.value[index]
    if (!option || option.disabled) return
    // This one now, and not the one that is still being made.
    giveUp()
    remember(option)
    hooks.take(option, pressed)
  }

  onScopeDispose(giveUp)

  const shut = hooks.close ?? close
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
    if (event.key === 'Escape' && hooks.standing) {
      if (!text.value) return false
      event.preventDefault()
      event.stopPropagation()
      type('')
      return true
    }
    if (event.key === 'Escape' && (open.value || waiting.value || left.value)) {
      // Cancelled, so a dialog around it stays for the next Escape.
      event.preventDefault()
      event.stopPropagation()
      shut()
      return true
    }
    if (!open.value) return false
    if (event.key === 'PageDown' || event.key === 'PageUp') {
      if (event.shiftKey || event.ctrlKey || event.metaKey) return false
      event.preventDefault()
      if (state.value === 'ready') activate(moveActive(active.value, count(), event.key, isEnabled, pageRows) ?? -1)
      return true
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (event.repeat) return true
      if (state.value === 'failed') look(false)
      else if (state.value === 'loading') {
        if (text.value?.trim()) early()
      } else if (active.value >= 0) take(active.value)
      else if (text.value?.trim() && takeOwn(text.value)) return true
      // Nothing more to take: the next Enter is the form's. A text that finds nothing stays: it is not chosen, and it must not look so.
      else if (state.value === 'ready' && hooks.several && !hooks.standing && !text.value?.trim()) shut()
      return true
    }
    return false
  }

  return {
    id, open, standing: hooks.standing === true, text, waiting, typed, left, asked, rows, sections, total, drawn, state, failure, offered, offers, creating, refused, missed, deciding, active, activeId,
    isChosen, isEnabled, optionId, find, arrived, activate, show, close, leave, hold, type, take, keydown,
    gone: () => { if (!open.value && !waiting.value) reset() },
    retry: () => look(false),
  }
}
