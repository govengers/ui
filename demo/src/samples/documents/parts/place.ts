// Fields, checks and changes know where on the page they come from. Whoever shows the page provides
// the place, whatever stands beside it points at it: a fact under the pointer, a field in focus.
import { inject, provide, ref, shallowRef, type InjectionKey, type Ref, type ShallowRef } from 'vue'
import type { MarkLink } from '../../../../../ui/blocks/PageViewer/pages'

export interface Place {
  /** Blocks with a highlighter over them: what the application wants a person to look at. */
  marked: Ref<readonly string[]>
  /** The block that is pointed at now. */
  pointed: Ref<string | null>
  /** The last wish to see a block; a new object each time, so the same block can be asked for twice. */
  wanted: ShallowRef<{ block: string } | undefined>
  /** Marks it without moving the page. */
  point(block: string | null): void
  /** Marks it and brings it into sight. */
  show(block: string | null): void
}
const key: InjectionKey<Place> = Symbol('place on the page')

export function providePlace(): Place {
  const [marked, pointed, wanted] = [ref<readonly string[]>([]), ref<string | null>(null), shallowRef<{ block: string }>()]
  const place: Place = {
    marked, pointed, wanted,
    point: (block) => { pointed.value = block },
    show(block) {
      pointed.value = block
      if (block !== null) wanted.value = { block }
    },
  }
  provide(key, place)
  return place
}
/** The same for the pages of a PageViewer: whatever points at a block lights its mark there. */
export function providePlaceOf(link: MarkLink): void {
  const place = providePlace()
  provide(key, { ...place, point: (block) => { link.lit.value = block ?? undefined }, show: (block) => { if (block !== null) link.show(block) } })
}
export function usePlace(): Place {
  const place = inject(key, undefined)
  if (place === undefined) throw new Error('usePlace(): providePlace() is missing above it')
  return place
}
