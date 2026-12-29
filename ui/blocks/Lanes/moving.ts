// moving: a bar goes somewhere else, with the mouse, a finger, the keys or the menu, by the rules of
// rules.ts. While it is in the hand everything that would give way is already drawn where it would go;
// what is not allowed is said in words, and the bar goes back.
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { useDrag, type StepKey } from '../../drag'
import { errorText } from '../../submit'
import type { Axis } from './axis'
import { givenBack, hasBegun, type LaneMove, type Shown } from './lanes'
import type { LaneWords } from './words'
import { conflictsOf, endedAt, follow, movedTo, stepOf, type Conflict, type Shift } from './rules'
import { addDays, type Calendar } from './time'

/** A place for a bar. */
interface Spot { row: string; start: number; end: number }

export interface Draft extends Shift {
  /** In the hand now, or only told by the menu. */
  by: 'pointer' | 'keyboard'
  pushed: Shift[]
  /** What the plan would contradict that it does not now, or not as badly. */
  conflicts: Conflict[]
  /** All that it would contradict, by the one that begins too early, the worst first. */
  against: ReadonlyMap<string, readonly Conflict[]>
  refused: string | undefined
  move: LaneMove
}

export interface MovingOptions {
  /** Holds what is on its way to the server where it is to stand; `items` has it in it. */
  send: (shifts: ReadonlyMap<string, Shift>, answer: Promise<unknown>, refused: (failure: unknown, ids: readonly [string, ...string[]]) => void) => void
  items: () => ReadonlyMap<string, Shown>
  axis: () => Axis
  calendar: () => Calendar
  step: () => number | undefined
  words: LaneWords
  move: () => ((move: LaneMove) => unknown) | undefined
  refuse: () => ((move: LaneMove) => string | undefined) | undefined
  resize: () => boolean
  across: () => boolean
  /** The rows something may be put into, from top to bottom. */
  rows: () => readonly string[]
  /** Why nothing may be put into that one. */
  barred: (row: string) => string | undefined
  rowLabel: (id: string) => string
  nameOf: (id: string, beside?: string) => string
  /** Units from the start of the lanes to that px of the window. */
  unitsAt: (x: number) => number
  /** The row at that place; undefined far beside all of them. */
  rowAt: (x: number, y: number) => string | undefined
  rtl: () => boolean
}

export function useMoving(options: MovingOptions) {
  const { items, axis, calendar, words, words: { t } } = options
  const step = (): number => stepOf(axis(), options.step())
  const refusal = shallowRef<{ id: string; text: string }>()
  /** Units between the start of the bar and the pointer. */
  let grab = 0
  let pressed = false
  let settled = 0

  /** What may be done to it. What runs or is paused has begun: only its end moves. */
  const grips = (item: Shown | undefined): 'all' | 'end' | 'none' => (!item || !options.move() || item.held || item.open || step() <= 0 ? 'none' : hasBegun(item.item) ? (options.resize() && !item.mark ? 'end' : 'none') : 'all')
  /** It can be lifted, or it says why it stays; on the others Space opens what a press does. */
  const answers = (item: Shown): boolean => grips(item) !== 'none' || (options.move() !== undefined && !!item.item.fixed)
  const resizable = (item: Shown): boolean => options.resize() && !item.mark && grips(item) !== 'none'
  const spotOf = ({ row, start, end }: Shown): Spot => ({ row, start, end })
  const { nameOf } = options

  function consequence(id: string, spot: Spot, alone: boolean): { move: LaneMove; pushed: Shift[]; conflicts: Conflict[] } {
    const all = items()
    const { pushed, conflicts } = follow(all, { id, ...spot }, calendar(), alone)
    const back = (shift: Shift) => givenBack(all.get(shift.id)!, shift)
    return { move: { id, shifts: [back({ id, ...spot }), ...pushed.map(back)], conflicts, alone }, pushed, conflicts }
  }
  const before = computed(() => new Map(follow(items(), { id: '', row: '', start: 0, end: 0 }, calendar(), true).conflicts.map((each) => [`${each.id} ${each.after}`, each.by])))
  /** New ones, and those that get worse. */
  const added = (conflicts: readonly Conflict[]): Conflict[] => conflicts.filter((each) => each.by > (before.value.get(`${each.id} ${each.after}`) ?? 0))
  /** Why this move may not be: the row takes nothing, or the page says no. */
  const refuse = (move: LaneMove, to: string): string | undefined => (to === items().get(move.id)?.row ? undefined : options.barred(to)) ?? options.refuse()?.(move)

  // ---- By pointer and by keys ----

  /** By hand it stays where one sees it: beyond the time that is shown it would be gone, and the focus with it. */
  const inSight = (spot: Spot, before: Spot): Spot => (spot.end > axis().from && spot.start < axis().to ? spot : before)
  function whereTo(id: string, x: number, y: number, last: Spot): Spot | undefined {
    const item = items().get(id)
    const row = options.rowAt(x, y)
    if (!item || row === undefined) return undefined
    return inSight({ row: options.across() ? row : item.row, ...movedTo(item, axis().timeAt(options.unitsAt(x) - grab), step(), calendar()) }, { ...last, row: options.across() ? row : item.row })
  }
  /** One step further: the whole of it, or its end. `times`: so many steps at once. */
  function shifted(item: Shown, spot: Spot, side: 1 | -1, end: boolean, times = 1): Spot {
    const here = { ...item, ...spot }
    const minutes = step() * times * side
    const by = (moment: number): number => (minutes % 1440 === 0 ? addDays(moment, minutes / 1440) : moment + minutes * 60_000)
    if (end || grips(item) === 'end') return resizable(item) ? { row: spot.row, ...endedAt(here, 'end', by(spot.end), step(), calendar()) } : spot
    return { row: spot.row, ...movedTo(here, by(spot.start), step(), calendar()) }
  }
  function stepFrom(id: string, spot: Spot, key: StepKey, shift: boolean): Spot | undefined {
    const item = items().get(id)
    if (!item) return undefined
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      if (!options.across() || grips(item) !== 'all') return spot
      const rows = options.rows()
      const at = rows.indexOf(spot.row) + (key === 'ArrowUp' ? -1 : 1)
      return { ...spot, row: rows[at] ?? spot.row }
    }
    if (key === 'Home' || key === 'End') return undefined
    // Page up and down: a week of days, a month of weeks, an hour of quarters.
    const large = key === 'PageUp' || key === 'PageDown'
    const later = key === 'PageDown' || key === (options.rtl() ? 'ArrowLeft' : 'ArrowRight')
    return inSight(shifted(item, spot, later ? 1 : -1, shift, large ? (step() >= 1440 && step() < 10_080 ? 7 : 4) : 1), spot)
  }

  const naming = { name: ([id]: readonly string[]) => nameOf(partOf(id!).id), where: (spot: Spot, [id]: readonly string[], mod: boolean) => told(partOf(id!).id, spot, mod) }
  const whole = useDrag<Spot>({
    from: (id) => {
      const item = items().get(id)
      const may = grips(item)
      return item && (may === 'all' || (may === 'end' && !pressed)) ? spotOf(item) : undefined
    },
    at: (x, y, { ids: [id], spot }) => { const item = items().get(id); return item && whereTo(id, x, y, spot ?? spotOf(item)) },
    step: (key, { ids: [id], spot }, shift) => spot && stepFrom(id, spot, key, shift),
    drop: ({ ids: [id], spot, mod }) => commit(id, spot, mod),
    ...naming,
    // The bar itself goes from step to step, in every row it is held over: a copy beside it would be a second answer.
    ghost: 'none',
  })
  const ends = useDrag<Spot>({
    from: (key) => {
      const { id, edge } = partOf(key)
      const item = items().get(id)
      return item && resizable(item) && (edge === 'end' || grips(item) === 'all') ? spotOf(item) : undefined
    },
    at: (x, _y, { ids: [key] }) => {
      const { id, edge } = partOf(key)
      const item = items().get(id)
      return item && { row: item.row, ...endedAt(item, edge!, axis().timeAt(options.unitsAt(x) - grab), step(), calendar()) }
    },
    step: () => undefined,
    drop: ({ ids: [key], spot, mod }) => commit(partOf(key).id, spot, mod),
    ...naming,
    ghost: 'none',
  })

  /** What would happen now; undefined while nothing is in the hand. */
  const draft = computed((): Draft | undefined => {
    const lift = whole.lift.value ?? ends.lift.value
    if (!lift) return undefined
    const { id } = partOf(lift.ids[0])
    const item = items().get(id)
    if (!item) return undefined
    const spot = lift.moved && lift.spot ? lift.spot : spotOf(item)
    const { move, pushed, conflicts } = consequence(id, spot, lift.mod)
    return { id, ...spot, by: lift.by, pushed, conflicts: added(conflicts), against: conflictsOf(conflicts), refused: lift.moved ? refuse(move, spot.row) : undefined, move }
  })

  /**
   * The rows that would not take what is in the hand at the time it is held at: they step back, and what is left is
   * where it can go. Asked of so many rows at most: it is counted at every step.
   */
  const closed = computed((): ReadonlySet<string> => {
    const now = draft.value
    const all = options.rows()
    if (!now || !options.across() || !options.refuse() || all.length > 60 || grips(items().get(now.id)) !== 'all') return new Set()
    return new Set(all.filter((row) => row !== now.row && refuse(consequence(now.id, { row, start: now.start, end: now.end }, now.move.alone).move, row) !== undefined))
  })

  /** The place in words: the dates, what gives way, what then contradicts, or why it is not allowed. */
  function told(id: string, spot: Spot, alone: boolean): string {
    const item = items().get(id)
    if (!item) return ''
    const { move, pushed, conflicts } = consequence(id, spot, alone)
    const refused = refuse(move, spot.row)
    return [
      ...(spot.row === item.row ? [] : [options.rowLabel(spot.row)]),
      words.dates({ ...item, ...spot }),
      ...(refused === undefined ? [
        ...(pushed.length === 0 ? [] : [t('ui.lanesPushed', { n: pushed.length }, pushed.length)]),
        ...added(conflicts).slice(0, 2).map((each) => words.conflict(each, { nameOf, itemOf: (id) => items().get(id) })),
      ] : [refused]),
    ].reduce((text, next) => `${text}${/\.$/.test(text) ? '' : '.'} ${next}`)
  }

  // ---- Putting it there ----

  /** False: it stays, and the reason stands at the bar. */
  function commit(id: string, spot: Spot, alone: boolean): Promise<unknown> | false | void {
    const { move, pushed } = consequence(id, spot, alone)
    settled = performance.now()
    const reason = refuse(move, spot.row)
    refusal.value = undefined
    if (reason !== undefined) {
      refusal.value = { id, text: reason }
      return false
    }
    const answer = options.move()?.(move)
    if (!(answer instanceof Promise)) return answer === false ? false : undefined
    options.send(new Map([{ id, ...spot }, ...pushed].map((shift) => [shift.id, shift])), answer, (failure, [back]) => { refusal.value = { id: back, text: errorText(failure, t) } })
    const settle = (): void => { settled = performance.now() }
    answer.then(settle, settle)
    return answer
  }
  /** Answers whether it went: a dialog waits for that. */
  const move = async (id: string, spot: Partial<Spot>): Promise<boolean> => {
    // A menu and a dialog are no press on the bar: also the end of what runs moves from there.
    pressed = false
    const item = items().get(id)
    return item !== undefined && whole.move(id, { ...spotOf(item), ...spot })
  }

  /** One step from where it is, for the menu: later or earlier, whichever way the page is read. */
  function nudge(id: string, side: 1 | -1, end = false): void {
    pressed = false
    const item = items().get(id)
    if (item) void whole.move(id, shifted(item, spotOf(item), side, end))
  }
  /** Why it may not go there, before anybody tries. */
  const refusedAt = (id: string, spot: Spot): string | undefined => refuse(consequence(id, spot, false).move, spot.row)

  // ---- What a bar binds ----

  type Bound = ReturnType<typeof whole.item> & Record<string, unknown>
  const bound = new Map<string, { bar: Bound; start: Bound; end: Bound }>()
  /** Space on what is fixed: a key that does nothing leaves one wondering, so the reason comes to the bar. */
  function stays(id: string): boolean {
    const fixed = options.move() && !draft.value ? items().get(id)?.item.fixed : undefined
    if (!fixed) return false
    refusal.value = { id, text: typeof fixed === 'string' ? fixed : t('ui.lanesFixed') }
    return true
  }
  /** Made once for each bar and outside of any render: a lift must not draw every row anew. */
  watch(() => [...items().keys()], (ids) => {
    for (const id of bound.keys()) if (!ids.includes(id)) bound.delete(id)
    for (const id of ids) if (!bound.has(id)) {
      const press = (edge: 'start' | 'end') => (event: PointerEvent): void => {
        // A second finger takes nothing, and the first one still holds what it took.
        if (!event.isPrimary || draft.value) return
        const item = items().get(id)
        pressed = true
        if (item) grab = options.unitsAt(event.clientX) - axis().at(item[edge])
      }
      const bar = whole.item(id, { keys: true })
      const strip = ({ 'data-lifted': _, style: _style, ...rest }: Record<string, unknown>): Record<string, unknown> => rest
      const along = (attributes: Record<string, unknown>, edge: 'start' | 'end') => {
        const { onPointerdown, onKeydown, ...rest } = strip(attributes) as { onPointerdown: (event: PointerEvent) => void; onKeydown?: (event: KeyboardEvent) => void }
        return {
          ...rest,
          onPointerdown: (event: PointerEvent) => {
            // A press on an end comes by here on its way up; the bar itself was not taken.
            if ((event.target as Element).closest('[data-drag-item]') === event.currentTarget) press(edge)(event)
            onPointerdown(event)
          },
          ...(onKeydown ? { onKeydown: (event: KeyboardEvent) => { pressed = false; if (event.key === ' ' && stays(id)) event.preventDefault(); else onKeydown(event) } } : {}),
        } as unknown as Bound
      }
      bound.set(id, { bar: along(bar, 'start'), start: along(ends.item(`start:${id}`), 'start'), end: along(ends.item(`end:${id}`), 'end') })
    }
  }, { immediate: true })

  watch(draft, (now, last) => {
    if (!now && last) settled = performance.now()
    if (now && !last) refusal.value = undefined
  }, { flush: 'sync' })
  onBeforeUnmount(() => bound.clear())

  return {
    draft, closed, refusal, grips, answers, resizable, move, nudge, refusedAt, consequence, added,
    bind: (id: string) => bound.get(id)!,
    /** A move just ended here: what goes to its place, or back, may be seen going. */
    justSettled: () => performance.now() - settled < 400,
    stop: () => { whole.stop(); ends.stop() },
    Words: whole.Words,
    EndWords: ends.Words,
  }
}
export type Moving = ReturnType<typeof useMoving>

/** 'end:b7' is the end of b7, 'b7' the whole bar. */
function partOf(key: string): { id: string; edge?: 'start' | 'end' } {
  const [, edge, id] = /^(start|end):([\s\S]*)$/.exec(key) ?? []
  return id === undefined ? { id: key } : { id, edge: edge as 'start' | 'end' }
}
