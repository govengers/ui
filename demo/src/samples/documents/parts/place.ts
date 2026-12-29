// Fields, checks and changes know where on the page they come from. The view that shows the pages gives
// their link, whatever stands beside them is tied to a place: a fact under the pointer, a field in focus,
// and the other way round, a press on the page leads to what was read there.
import { inject, provide, type InjectionKey, type Ref } from 'vue'
import type { MarkLink } from '../../../../../ui/blocks/PageViewer/pages'

export interface Place {
  /** For the element that belongs to the block: `v-bind="of(block)"`. Without a block it is tied to nothing. */
  of(block: string | null): Record<string, unknown>
  /** Lights the block and brings it into sight. */
  show(block: string | null): void
  /** The other way round: what belongs to the block has the focus. False where nothing beside the page does. */
  follow(block: string): boolean
  /** Which one is lit. */
  lit(): string | undefined
}
const key: InjectionKey<Place> = Symbol('place on the page')

/** `first`: what has to happen before a place can be shown, when the page it is on is another one. */
export function providePlace(link: MarkLink, first: () => Promise<unknown> | undefined = () => undefined): Place {
  const show = (block: string | null): void => {
    if (block === null) return
    const ready = first()
    if (ready === undefined) link.show(block)
    else void ready.then(() => link.show(block))
  }
  const place: Place = { of: (block) => (block === null ? {} : link.of(block)), show, follow: link.follow, lit: () => link.lit.value }
  provide(key, place)
  return place
}
export function usePlace(): Place {
  const place = inject(key, undefined)
  if (place === undefined) throw new Error('usePlace(): providePlace(link) is missing above it')
  return place
}

/** A panel over the page goes away when a place on it is asked for, and with it the focus that held the light: it is lit again then. */
export function useWayToPage(place: Place, panel: Ref<boolean>): { toPage(): void; arrived(): void } {
  let block: string | undefined
  return {
    toPage() { block = place.lit(); panel.value = false },
    arrived() { place.show(block ?? null); block = undefined },
  }
}
