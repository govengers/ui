// moving: a bar goes somewhere else, with the mouse, a finger, the keys or the menu, by the rules of
// rules.ts. While it is in the hand everything that would give way is already drawn where it would go;
// what is not allowed is said in words, and the bar goes back.
import { computed, onBeforeUnmount, shallowRef, watch, type ShallowRef } from 'vue'
import { useDrag, type StepKey } from '../../drag'
import { errorText } from '../../submit'
import type { Axis } from './axis'
import { givenBack, type LaneMove, type Shown } from './lanes'
import type { LaneWords } from './words'
import { endedAt, follow, movedTo, stepOf, type Conflict, type Shift } from './rules'
import { addDays, type Calendar } from './time'

/** A place for a bar. */
interface Spot { row: string; start: number; end: number }

export interface Draft extends Shift {
  /** In the hand now, or only told by the menu. */
  by: 'pointer' | 'keyboard'
  pushed: Shift[]
  /** What the plan would contradict that it does not now. */
  conflicts: Conflict[]
  refused: string | undefined
  move: LaneMove
}

export interface MovingOptions {
  /** Moves on their way to the server: `items` has them in it, so they are drawn there already. */
  sent: ShallowRef<ReadonlyMap<string, Shift>>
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
  rowLabel: (id: string) => string
  nameOf: (id: string, beside?: string) => string
  /** Units from the start of the lanes to that px of the window. */
  unitsAt: (x: number) => number
  /** The row at that px; undefined far above or below all of them. */
  rowAt: (y: number) => string | undefined
  rtl: () => boolean
}

export function useMoving(options: MovingOptions) {
  const { items, axis, calendar, sent, words, words: { t } } = options
  const step = (): number => stepOf(axis(), options.step())
  const refusal = shallowRef<{ id: string; text: string }>()
  /** Units between the start of the bar and the pointer. */
  let grab = 0
  let pressed = false
  let settled = 0

  /** What may be done to it. What runs has begun: only its end moves. */
  const grips = (item: Shown | undefined): 'all' | 'end' | 'none' => (!item || !options.move() || item.held || item.open || step() <= 0 ? 'none' : item.item.state === 'running' ? (options.resize() && !item.mark ? 'end' : 'none') : 'all')
  const resizable = (item: Shown): boolean => options.resize() && !item.mark && grips(item) !== 'none'
  const spotOf = ({ row, start, end }: Shown): Spot => ({ row, start, end })
  const { nameOf } = options

  function consequence(id: string, spot: Spot, alone: boolean): { move: LaneMove; pushed: Shift[]; conflicts: Conflict[] } {
    const all = items()
    const { pushed, conflicts } = follow(all, { id, ...spot }, calendar(), alone)
    const back = (shift: Shift) => givenBack(all.get(shift.id)!, shift)
    return { move: { id, shifts: [back({ id, ...spot }), ...pushed.map(back)], conflicts, alone }, pushed, conflicts }
  }
  const before = computed(() => new Set(follow(items(), { id: '', row: '', start: 0, end: 0 }, calendar(), true).conflicts.map((each) => `${each.id} ${each.after}`)))
  const added = (conflicts: readonly Conflict[]): Conflict[] => conflicts.filter((each) => !before.value.has(`${each.id} ${each.after}`))

  // ---- By pointer and by keys ----

  function whereTo(id: string, x: number, y: number): Spot | undefined {
    const item = items().get(id)
    const row = options.rowAt(y)
    if (!item || row === undefined) return undefined
    return { row: options.across() ? row : item.row, ...movedTo(item, axis().timeAt(options.unitsAt(x) - grab), step(), calendar()) }
  }
  function stepFrom(id: string, spot: Spot, key: StepKey, shift: boolean): Spot | undefined {
    const item = items().get(id)
    if (!item) return undefined
    const here = { ...item, ...spot }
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
    const minutes = step() * (large ? (step() >= 1440 ? (step() >= 10_080 ? 4 : 7) : 4) : 1) * (later ? 1 : -1)
    const by = (moment: number): number => (minutes % 1440 === 0 ? addDays(moment, minutes / 1440) : moment + minutes * 60_000)
    if (shift || grips(item) === 'end') return resizable(item) ? { row: spot.row, ...endedAt(here, 'end', by(spot.end), step(), calendar()) } : spot
    return { row: spot.row, ...movedTo(here, by(spot.start), step(), calendar()) }
  }

  const naming = { name: ([id]: readonly string[]) => nameOf(partOf(id!).id), where: (spot: Spot, [id]: readonly string[]) => told(partOf(id!).id, spot) }
  const whole = useDrag<Spot>({
    from: (id) => {
      const item = items().get(id)
      const may = grips(item)
      return item && (may === 'all' || (may === 'end' && !pressed)) ? spotOf(item) : undefined
    },
    at: (x, y, { ids: [id] }) => whereTo(id, x, y),
    step: (key, { ids: [id], spot }, shift) => spot && stepFrom(id, spot, key, shift),
    drop: ({ ids: [id], spot, mod }) => commit(id, spot, mod),
    ...naming,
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
    return { id, ...spot, by: lift.by, pushed, conflicts: added(conflicts), refused: lift.moved ? options.refuse()?.(move) : undefined, move }
  })

  /** The place in words: the dates, what gives way, what then contradicts, or why it is not allowed. */
  function told(id: string, spot: Spot): string {
    const item = items().get(id)
    if (!item) return ''
    const { move, pushed, conflicts } = consequence(id, spot, whole.lift.value?.mod ?? false)
    const refused = options.refuse()?.(move)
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
    const reason = options.refuse()?.(move)
    refusal.value = undefined
    if (reason !== undefined) {
      refusal.value = { id, text: reason }
      return false
    }
    const answer = options.move()?.(move)
    if (!(answer instanceof Promise)) return answer === false ? false : undefined
    const mine = new Map([...sent.value, ...[{ id, ...spot }, ...pushed].map((shift) => [shift.id, shift] as const)])
    sent.value = mine
    const end = (): void => {
      settled = performance.now()
      // A second move of the same bar is still under way: that one counts.
      sent.value = new Map([...sent.value].filter(([key, shift]) => mine.get(key) !== shift))
    }
    return answer.then((went) => {
      end()
      return went
    }, (failure: unknown) => {
      end()
      refusal.value = { id, text: errorText(failure, t) }
      throw failure
    })
  }
  const move = (id: string, spot: Partial<Spot>): void => {
    const item = items().get(id)
    if (item) whole.move(id, { ...spotOf(item), ...spot })
  }

  /** One step from where it is, for the menu. */
  function nextTo(id: string, key: StepKey, shift: boolean): Spot | undefined {
    const item = items().get(id)
    return item && stepFrom(id, spotOf(item), key, shift)
  }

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
    draft, refusal, grips, resizable, move, nextTo, consequence, added,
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
