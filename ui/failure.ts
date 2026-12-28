// failure: why the rows on the screen are not up to date, until new ones came. `retry` clears the `error` of a
// list at once, and what stands there is no newer than before: a notice that went with it would say that all is
// well while nobody knows.
import { computed, shallowReadonly, shallowRef, watch, type ComputedRef, type Ref } from 'vue'

/** What `useLiveList` answers, or anything shaped like it. `items` is another array with every answer. */
export interface Read {
  error: Readonly<Ref<unknown>>
  stale: Readonly<Ref<boolean>>
  items: Readonly<Ref<unknown>>
}

export interface Failure {
  /** The last failure; undefined as soon as new rows came. */
  failure: Readonly<Ref<unknown>>
  /** It is being tried again: the `loading` of the Button. */
  trying: ComputedRef<boolean>
}

export function useFailure(read: Read): Failure {
  const failure = shallowRef(read.error.value)
  let fresh = false
  watch([read.error, read.stale, read.items], ([error, stale, items], [, , before]) => {
    fresh = error === undefined && (fresh || items !== before)
    if (error !== undefined || (fresh && !stale)) failure.value = error
  })
  return { failure: shallowReadonly(failure), trying: computed(() => failure.value !== undefined && read.error.value === undefined) }
}
