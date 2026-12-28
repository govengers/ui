// One's own order of channels, by hand: what useDrag needs to know of the list, and where the line stands
// that shows the place. A finger that rests opens the menu instead, which moves a channel up and down, too.
import { computed } from 'vue'
import { useDrag, type Lift, type StepKey } from '../../../../../ui/drag'
import { sectionsOf, spotOf, spotsFor, type Spot } from '../derive/list'
import { isChannel } from '../derive/places'
import { state } from '../state'
import type { Id } from '../types'
import { useWords } from '../words'
import type { useRoomActs } from './roomActs'

/** So far beside the list, in px, it is still meant. */
const near = 48
const same = (one: Spot, other: Spot | undefined): boolean => one.section === other?.section && one.at === other.at

/** The place whose edge is nearest to the pointer: above a channel, or below the last one of a heading. */
function spotAt(x: number, y: number, id: Id, elementOf: (id: Id) => HTMLElement | null): Spot | undefined {
  let nearest: { spot: Spot; far: number } | undefined
  for (const { section, ids } of sectionsOf(state)) {
    const others = ids.filter((other) => other !== id)
    // Alone under its heading it keeps the heading in the list.
    const boxes = (others.length > 0 ? others : [id]).map((each) => elementOf(each)?.getBoundingClientRect()).filter((box) => box !== undefined && box.height > 0) as DOMRect[]
    if (boxes.length === 0 || x < boxes[0]!.left - near || x > boxes[0]!.right + near) continue
    const edges = others.length > 0 && boxes.length === others.length ? [...boxes.map(({ top }) => top), boxes.at(-1)!.bottom] : [(boxes[0]!.top + boxes.at(-1)!.bottom) / 2]
    edges.forEach((edge, at) => {
      const far = Math.abs(y - edge)
      if (far <= near && (nearest === undefined || far < nearest.far)) nearest = { spot: { section, at }, far }
    })
  }
  return nearest?.spot
}

export function useListOrder({ move, whereOf }: Pick<ReturnType<typeof useRoomActs>, 'move' | 'whereOf'>) {
  const words = useWords()
  const drag = useDrag<Spot>({
    from: (id) => spotOf(state, id),
    at: (x, y, { ids: [id] }, elementOf) => spotAt(x, y, id, elementOf),
    step(key: StepKey, { ids: [id], spot }: Lift<Spot>) {
      const spots = spotsFor(state, id)
      const at = spots.findIndex((each) => same(each, spot))
      const next = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: spots.length - 1 }[key as string]
      return next === undefined ? undefined : spots[Math.min(Math.max(next, 0), spots.length - 1)]
    },
    drop: ({ ids: [id], spot }) => move(id, spot),
    name: ([id]) => words.where(id!),
    where: (spot, [id]) => whereOf(id!, spot),
    ghost: 'label',
  })

  /** The channel beside which the line stands, while something is on its way to another place. */
  const line = computed(() => {
    const lift = drag.lift.value
    if (!lift?.moved || lift.spot === undefined || same(lift.spot, spotOf(state, lift.ids[0]))) return undefined
    const { section, at } = lift.spot
    const others = sectionsOf(state).find((each) => each.section === section)?.ids.filter((id) => id !== lift.ids[0]) ?? []
    return others[at] !== undefined ? { id: others[at], side: 'before' } : { id: others.at(-1), side: 'after' }
  })

  /** For the entry of a channel; a direct conversation has its place by itself. */
  function attrsOf(id: Id | undefined): Record<string, unknown> {
    if (id === undefined || !isChannel(state.conversations[id])) return {}
    const { onPointerdown, ...item } = drag.item(id, { keys: true })
    return {
      ...item, 'data-place': line.value?.id === id ? line.value.side : undefined,
      onPointerdown: (event: PointerEvent) => { if (event.pointerType !== 'touch') onPointerdown(event) },
    }
  }
  return { attrsOf, Words: drag.Words }
}
