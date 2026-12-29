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
  /** Which one is lit. */
  lit(): string | undefined
}
const key: InjectionKey<Place> = Symbol('place on the page')

export function providePlace(link: MarkLink): Place {
  const place: Place = { of: (block) => (block === null ? {} : link.of(block)), show: (block) => { if (block !== null) link.show(block) }, lit: () => link.lit.value }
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
