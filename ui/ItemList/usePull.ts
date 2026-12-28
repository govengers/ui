// A finger pulls a row aside: to be done with it, or to keep it for later. The row goes with the finger,
// and one sign for the whole list lies under it and says what will happen. What was done takes the row
// out of the list; one that is still there afterwards comes back.
import { nextTick, ref, type Ref } from 'vue'
import { swipe, type Way } from '../swipe'
import type { ItemPull, ItemPulls } from './items'

type Side = keyof ItemPulls
export interface Pulled { side: Side; pull: ItemPull; far: boolean; top: number; height: number }

export function usePull(root: Readonly<Ref<HTMLElement | null>>, pullsOf: (id: string) => ItemPulls | undefined): {
  /** What lies under the row that is pulled, and where. */
  pulled: Ref<Pulled | undefined>
  /** For `pointerdown` in the list. */
  begin: (event: PointerEvent) => void
} {
  const pulled = ref<Pulled>()
  const mirrored = (): boolean => getComputedStyle(root.value!).direction === 'rtl'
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
  async function act(row: HTMLElement, side: Side, pull: ItemPull): Promise<void> {
    row.dataset['pulled'] = side
    try {
      await pull.run()
    } finally {
      await nextTick()
      delete row.dataset['pulled']
      void settle(row)
    }
  }

  function begin(event: PointerEvent): void {
    const target = event.target as Element
    const row = target.closest<HTMLElement>('.ui-item')
    if (event.pointerType === 'mouse' || !row || row.dataset['pulled'] !== undefined) return
    const pulls = pullsOf(row.dataset['row']!)
    const ways = (['left', 'right'] as const).filter((side) => pulls?.[side])
    if (!pulls || ways.length === 0) return
    swipe(event, row, ways.map(turned), (way) => void act(row, turned(way), pulls[turned(way)]!), (way, far) => {
      if (way === undefined) return void settle(row)
      const side = turned(way)
      row.dataset['pulls'] = ''
      pulled.value = { side, pull: pulls[side]!, far, top: row.offsetTop, height: row.offsetHeight }
    })
  }
  return { pulled, begin }
}
