// Fields, checks and changes know where on the page they come from. The view that shows the pages gives
// their link, whatever stands beside them points at a place: a fact under the pointer, a field in focus.
import { inject, provide, type InjectionKey } from 'vue'
import type { MarkLink } from '../../../../../ui/blocks/PageViewer/pages'

export interface Place {
  /** Lights the block without moving the page; null lets it go out. */
  point(block: string | null): void
  /** Lights it and brings it into sight. */
  show(block: string | null): void
}
const key: InjectionKey<Place> = Symbol('place on the page')

export function providePlace(link: MarkLink): void {
  const point = (block: string | null): void => { link.lit.value = block ?? undefined }
  provide(key, { point, show: (block) => (block === null ? point(null) : link.show(block)) })
}
export function usePlace(): Place {
  const place = inject(key, undefined)
  if (place === undefined) throw new Error('usePlace(): providePlace(link) is missing above it')
  return place
}
