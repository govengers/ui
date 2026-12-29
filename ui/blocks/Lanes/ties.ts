// ties: making and cutting the links between bars: dragged from the foot of one bar to another, or set in
// the dialog. A link that would close a circle, or is there already, is refused in words.
import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import { useDrag } from '../../drag'
import { errorText } from '../../submit'
import type { LaneLink, Shown } from './lanes'
import { comesAfter, conflictOf, type Conflict } from './rules'
import type { Calendar } from './time'
import type { LaneWords } from './words'

/** What is being tied now: from the foot of `after` to the pointer, or to the bar under it. */
export interface Tie {
  after: string
  /** In px of the window. */
  x: number
  y: number
  id: string | undefined
  refused: string | undefined
  conflict: Conflict | undefined
}

export interface TiesOptions {
  items: () => ReadonlyMap<string, Shown>
  calendar: () => Calendar
  words: LaneWords
  link: () => ((link: LaneLink) => unknown) | undefined
  refuse: () => ((link: Pick<LaneLink, 'id' | 'after'>) => string | undefined) | undefined
  nameOf: (id: string, beside?: string) => string
  refusal: Ref<{ id: string; text: string } | undefined>
}

export function useTies({ items, calendar, words: { t }, link, refuse: refusedBy, nameOf, refusal }: TiesOptions) {
  const at = ref({ x: 0, y: 0 })
  const partOf = (key: string): string => key.slice('tie:'.length)

  /** Why this one cannot wait for that one. */
  function refuse(id: string, after: string): string | undefined {
    const names = { name: nameOf(id, after), after: nameOf(after, id) }
    if (items().get(id)?.after.includes(after)) return t('ui.lanesTiedAlready', names)
    return id === after || comesAfter(items(), after, id) ? t('ui.lanesCircle', names) : refusedBy()?.({ id, after })
  }
  /** False: it was refused, and the reason stands at the bar. */
  function tie(id: string, after: string, cut = false): Promise<unknown> | false | void {
    const reason = cut ? undefined : refuse(id, after)
    refusal.value = reason === undefined ? undefined : { id, text: reason }
    if (reason !== undefined) return false
    const answer = link()?.({ id, after, cut })
    if (!(answer instanceof Promise)) return answer === false ? false : undefined
    return answer.catch((failure: unknown) => {
      refusal.value = { id, text: errorText(failure, t) }
      throw failure
    })
  }

  const drag = useDrag<{ id: string }>({
    // Its place is what it leads to; at first that is nothing.
    from: (key) => (link() && items().has(partOf(key)) ? { id: '' } : undefined),
    at: (x, y, { ids: [key] }) => {
      at.value = { x, y }
      const id = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-lane-item]')?.dataset['laneItem']
      return id === undefined || id === partOf(key) || !items().has(id) ? undefined : { id }
    },
    step: () => undefined,
    drop: ({ ids: [key], spot }) => tie(spot.id, partOf(key)),
    name: ([key]) => t('ui.lanesLinkFrom', { name: nameOf(partOf(key!)) }),
    where: ({ id }, [key]) => nameOf(id === '' ? partOf(key!) : id),
    ghost: 'none',
  })
  const now = computed((): Tie | undefined => {
    const lift = drag.lift.value
    if (!lift) return undefined
    const after = partOf(lift.ids[0])
    const id = lift.spot?.id || undefined
    const [item, before] = [items().get(id ?? ''), items().get(after)]
    const refused = id === undefined ? undefined : refuse(id, after)
    return { after, ...at.value, id, refused, conflict: item && before && refused === undefined ? conflictOf(item, before, calendar()) : undefined }
  })

  const bound = shallowRef(new Map<string, Record<string, unknown>>())
  /** Made once for each bar and outside of any render, as in moving.ts. */
  watch(() => [...items().keys()], (ids) => {
    for (const id of bound.value.keys()) if (!ids.includes(id)) bound.value.delete(id)
    for (const id of ids) if (!bound.value.has(id)) {
      const { 'data-lifted': _, style: _style, ...rest } = drag.item(`tie:${id}`) as Record<string, unknown>
      bound.value.set(id, rest)
    }
  }, { immediate: true })
  onBeforeUnmount(() => bound.value.clear())

  return { now, refuse, tie, can: (): boolean => link() !== undefined, bind: (id: string) => bound.value.get(id), Words: drag.Words }
}
export type Ties = ReturnType<typeof useTies>
