// moving: what is in the hand, what it would do where it is held, and putting it there. Where the pointer is
// over is the page's business; what is counted is in load.ts.
import { computed, shallowRef, watch } from 'vue'
import { useDrag, type StepKey } from '../../drag'
import { errorText } from '../../submit'
import { capacityOf, cellKey, isHeld, placeOf, samePlace, stepped, type Cell, type LoadItem, type LoadMove, type LoadPeriod, type LoadPlace, type LoadRow } from './load'

/** Under the rows stands what is not planned; as a place of a drag it is a row without a name. */
export const outside: LoadPlace = { row: '', period: '' }
const toPlace = (spot: LoadPlace): LoadPlace | null => (spot.row === '' ? null : spot)
const exact = (amount: number): number => Math.round(amount * 1000) / 1000

/**
 * What came into a cell since the page was opened, by the key of the cell, the last one last: moved by hand, by an
 * applied proposal or by somebody else. It stands at the end there, not in the middle of what was there; back where
 * it was at first it has its old place.
 */
function useArrived(items: () => readonly LoadItem[]) {
  const arrived = shallowRef<ReadonlyMap<string, string>>(new Map())
  const known = new Map<string, { first: string; now: string }>()
  watch(items, (all) => {
    const changed = new Map(arrived.value)
    let came = false
    for (const item of all) {
      const place = placeOf(item)
      const now = place ? cellKey(place.row, place.period) : ''
      const before = known.get(item.id)
      if (before?.now === now) continue
      known.set(item.id, { first: before?.first ?? now, now })
      if (!before) continue
      changed.delete(item.id)
      if (now !== '' && now !== before.first) changed.set(item.id, now)
      came = true
    }
    if (came) arrived.value = changed
  }, { immediate: true, flush: 'sync' })
  return arrived
}

export interface MovingOptions {
  items: () => readonly LoadItem[]
  /** In the order they stand. */
  rows: () => readonly LoadRow[]
  periods: () => readonly LoadPeriod[]
  /** Things can go out of the plan again. */
  tray: () => boolean
  /** The cells without what is in the hand. */
  cells: () => ReadonlyMap<string, Cell>
  move: () => ((move: LoadMove) => unknown) | undefined
  refuse: () => ((move: LoadMove) => string | undefined) | undefined
  /** The place under the pointer. */
  placeAt: (x: number, y: number) => LoadPlace | undefined
  rtl: () => boolean
  say: (amount: number, unit?: boolean) => string
  t: (key: string, values?: Record<string, unknown>) => string
}

export function useMoving(options: MovingOptions) {
  const { rows, periods, say, t } = options
  /** Moves on their way to the server: drawn as if they were done. */
  const sent = shallowRef<ReadonlyMap<string, LoadPlace | null>>(new Map())
  const items = computed(() => (sent.value.size === 0 ? options.items() : options.items().map((item) => {
    const to = sent.value.get(item.id)
    return to === undefined ? item : { ...item, row: to?.row ?? null, period: to?.period ?? null }
  })))
  const itemOf = computed(() => new Map(items.value.map((item) => [item.id, item])))
  const arrived = useArrived(() => items.value)
  const movable = (item: LoadItem): boolean => options.move() !== undefined && !isHeld(item)

  const nameOf = ({ row, period }: LoadPlace): string => [rows().find((each) => each.id === row)?.label, periods().find((each) => each.key === period)?.label].filter(Boolean).join(', ')
  function reasonFor(id: string, to: LoadPlace | null): string | undefined {
    const item = itemOf.value.get(id)
    return item && !samePlace(placeOf(item), to) ? options.refuse()?.({ id, from: placeOf(item), to }) : undefined
  }
  /** "Lena Aldermann, This week, 4.5 of 3 d, 1.5 d over". */
  function told(id: string, to: LoadPlace | null): string {
    const reason = reasonFor(id, to)
    if (to === null) return [t('ui.loadTray'), reason].filter(Boolean).join('. ')
    if (reason !== undefined) return `${nameOf(to)}. ${reason}`
    const item = itemOf.value.get(id)
    const row = rows().find((each) => each.id === to.row)
    const load = exact((options.cells().get(cellKey(to.row, to.period))?.was ?? 0) + (item && !samePlace(placeOf(item), to) ? item.amount : 0))
    const limit = row ? capacityOf(row, to.period) : 0
    return [nameOf(to), t('ui.amountOf', { value: say(load), limit: say(limit, true) }), ...(load > limit ? [t('ui.amountOver', { n: say(exact(load - limit), true) })] : [])].join(', ')
  }

  /** Answered, but its new place often comes a moment later with the data: until then it does not go back, or it is another button and the focus is lost. */
  function whenThere(id: string, to: LoadPlace | null, end: () => void): void {
    const there = (): boolean => { const item = options.items().find((each) => each.id === id); return item === undefined || samePlace(placeOf(item), to) }
    if (there()) return end()
    const done = (): void => { stop(); clearTimeout(timer); end() }
    const timer = setTimeout(done, 500)
    const stop = watch(options.items, () => { if (there()) done() })
  }
  /** What did not go, and why. */
  const refusal = shallowRef<{ id: string; text: string }>()
  /** False: it stays, and the reason stands at it. */
  function commit(id: string, to: LoadPlace | null): Promise<unknown> | false | void {
    const item = itemOf.value.get(id)
    if (!item) return false
    const reason = reasonFor(id, to)
    refusal.value = reason === undefined ? undefined : { id, text: reason }
    if (reason !== undefined) return false
    const answer = options.move()?.({ id, from: placeOf(item), to })
    if (!(answer instanceof Promise)) return answer === false ? false : undefined
    sent.value = new Map([...sent.value, [id, to]])
    // A second move of the same thing is still under way: that one counts.
    const end = (): void => { sent.value = new Map([...sent.value].filter(([key, place]) => key !== id || place !== to)) }
    return answer.then((went) => {
      if (went === false) end()
      else whenThere(id, to, end)
      return went
    }, (failure: unknown) => {
      end()
      refusal.value = { id, text: errorText(failure, t) }
      throw failure
    })
  }

  const drag = useDrag<LoadPlace>({
    from: (id) => {
      const item = itemOf.value.get(id)
      return item && movable(item) ? placeOf(item) ?? outside : undefined
    },
    at: options.placeAt,
    step: (key: StepKey, { spot }) => {
      if (!spot) return undefined
      const flipped = options.rtl() ? { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[key as string] ?? key : key
      const to = stepped(toPlace(spot), flipped, { rows: rows(), periods: periods(), tray: options.tray() })
      return to === undefined ? undefined : to ?? outside
    },
    drop: ({ ids: [id], spot }) => commit(id, toPlace(spot)),
    name: ([id]) => itemOf.value.get(id!)?.label ?? '',
    where: (spot, [id]) => told(id!, toPlace(spot)),
  })
  const draft = computed((): LoadMove | undefined => {
    const lift = drag.lift.value
    const item = lift && itemOf.value.get(lift.ids[0])
    if (!lift || !item) return undefined
    const from = placeOf(item)
    return { id: item.id, from, to: lift.moved && lift.spot ? toPlace(lift.spot) : from }
  })
  const refused = computed(() => (draft.value ? reasonFor(draft.value.id, draft.value.to) : undefined))
  const lifted = computed(() => {
    const lift = drag.lift.value
    return lift && draft.value ? { id: draft.value.id, by: lift.by, refused: refused.value !== undefined } : undefined
  })
  /**
   * What the other rows would get in the period something is held over: that is the answer to "who has time for
   * this?". `barred`: it may not. By the key of the cell.
   */
  const offers = computed((): ReadonlyMap<string, { more?: number; barred?: true }> => {
    const now = draft.value
    const found = new Map<string, { more?: number; barred?: true }>()
    if (!now?.to || samePlace(now.from, now.to)) return found
    const { period } = now.to
    const { amount } = itemOf.value.get(now.id)!
    for (const { id } of rows()) {
      const here = { row: id, period }
      if (samePlace(now.from, here)) continue
      found.set(cellKey(id, period), reasonFor(now.id, here) === undefined ? { more: amount } : { barred: true })
    }
    return found
  })

  const bound = new Map<string, Record<string, unknown>>()
  /** Made once for each thing and outside of any render: a lift must not draw every cell anew. */
  watch(() => [...itemOf.value.keys()], (ids) => {
    for (const id of bound.keys()) if (!itemOf.value.has(id)) bound.delete(id)
    for (const id of ids) if (!bound.has(id)) {
      const { 'data-lifted': _, ...rest } = drag.item(id, { keys: true })
      bound.set(id, rest)
    }
  }, { immediate: true })

  return {
    items, itemOf, arrived, movable, draft, refused, refusal, lifted, offers, reasonFor, nameOf, Words: drag.Words,
    moveTo: (id: string, to: LoadPlace | null): void => { drag.move(id, to ?? outside) },
    bind: (item: LoadItem): Record<string, unknown> => (movable(item) ? bound.get(item.id) ?? {} : {}),
  }
}
export type Moving = ReturnType<typeof useMoving>
