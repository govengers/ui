// A finger pulls a row aside: to be done with it, or to keep it for later. The row goes with the finger,
// and one sign for the whole list lies under it and says what will happen. What was done takes the row
// out of the list; one that is still there afterwards comes back.
import { computed, nextTick, reactive, ref, shallowRef, type ComputedRef, type Ref } from 'vue'
import { swipe, type Way } from '../swipe'
import type { ItemPull, ItemPulls } from './items'

type Side = keyof ItemPulls
export interface Pulled { side: Side; pull: ItemPull; far: boolean; top: number; height: number }
/** What a pull was meant to do and did not, and to which row: what it was called then. */
export interface Refused { id: string; side: Side; label: string; title: string; failure: unknown }

/** `rowOf`: a row that is there, by its id, and what can be done with it now. */
export function usePull(root: Readonly<Ref<HTMLElement | null>>, rowOf: (id: string) => { title: string; pulls: ItemPulls | undefined } | undefined): {
  /** What lies under the row that is pulled, and where. */
  pulled: Ref<Pulled | undefined>
  /** For `pointerdown` in the list. */
  begin: (event: PointerEvent) => void
  /** Rows whose call is on its way: nobody goes to them, ticks them or pulls them meanwhile. */
  busy: ReadonlySet<string>
  /** The last one that did not go through. Each is there until it is tried again or put aside, and the one before it comes up again then. */
  refused: ComputedRef<Refused | undefined>
  /** Whether the very same can be tried once more: the row is there, and its pull still means that. */
  can: (what: Refused) => boolean
  again: () => Promise<void>
  dismiss: () => void
} {
  const pulled = ref<Pulled>()
  const all = shallowRef<readonly Refused[]>([])
  const refused = computed(() => all.value.at(-1))
  const busy = reactive(new Set<string>())
  const mirrored = (): boolean => !!root.value && getComputedStyle(root.value).direction === 'rtl'
  const turned = (way: Way): Side => ((way === 'left') === mirrored() ? 'right' : 'left')

  /** The sign goes when the row lies over it again, or when the ones below have closed up over it. */
  async function settle(row: HTMLElement): Promise<void> {
    await nextTick()
    await Promise.allSettled((root.value?.getAnimations?.({ subtree: true }) ?? []).map(({ finished }) => finished))
    if (row.dataset['swiping'] !== undefined || row.dataset['pulled'] !== undefined) return
    delete row.dataset['pulls']
    pulled.value = undefined
  }

  // The way out is drawn on the element itself: Vue does not draw a row again that is taken out of the list.
  async function act(row: HTMLElement, side: Side, label: string): Promise<void> {
    row.dataset['pulled'] = side
    // Out of sight it can be reached by no key either.
    row.inert = true
    try {
      await run(row.dataset['row']!, side, label)
    } finally {
      await nextTick()
      row.inert = false
      delete row.dataset['pulled']
      void settle(row)
    }
  }

  /** `label`: what the person read. The row may have changed under the finger or since, and its pull with it: then nothing is done. */
  async function run(id: string, side: Side, label: string): Promise<void> {
    const item = rowOf(id)
    const pull = item?.pulls?.[side]
    if (!item || pull?.label !== label || busy.has(id)) return
    all.value = all.value.filter((each) => each.id !== id)
    busy.add(id)
    try {
      await pull.run()
    } catch (failure) {
      all.value = [...all.value, { id, side, label, title: item.title, failure }]
    } finally {
      busy.delete(id)
    }
  }
  const can = ({ id, side, label }: Refused): boolean => rowOf(id)?.pulls?.[side]?.label === label
  async function again(): Promise<void> {
    if (refused.value) await run(refused.value.id, refused.value.side, refused.value.label)
  }

  function begin(event: PointerEvent): void {
    const target = event.target as Element
    const row = target.closest<HTMLElement>('.ui-item')
    if (event.pointerType === 'mouse' || !row || row.dataset['pulled'] !== undefined) return
    const pulls = rowOf(row.dataset['row']!)?.pulls
    const ways = (['left', 'right'] as const).filter((side) => pulls?.[side])
    if (!pulls || ways.length === 0) return
    swipe(event, row, ways.map(turned), (way) => void act(row, turned(way), pulls[turned(way)]!.label), (way, far) => {
      if (way === undefined) return void settle(row)
      const side = turned(way)
      row.dataset['pulls'] = ''
      pulled.value = { side, pull: pulls[side]!, far, top: row.offsetTop, height: row.offsetHeight }
    })
  }
  return { pulled, begin, busy, refused, can, again, dismiss: () => { all.value = all.value.slice(0, -1) } }
}
