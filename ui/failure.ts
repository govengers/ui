// failure: why the rows on the screen are not up to date, until new ones came. `retry` clears the `error` of a
// list at once, and what stands there is no newer than before: a notice that went with it would say that all is
// well while nobody knows.
import { computed, shallowRef, watch, type ComputedRef, type Ref } from 'vue'

/** What `useLiveList` or `useLive` answers, or anything shaped like it. `items` or `data` is another one with every answer. */
export type Read = { error: Readonly<Ref<unknown>>; stale: Readonly<Ref<boolean>> } & ({ items: Readonly<Ref<unknown>> } | { data: Readonly<Ref<unknown>> })

export interface Failure {
  /** The last failure, of several reads that of the first; undefined as soon as new rows came. */
  failure: Readonly<Ref<unknown>>
  /** All that failed is being tried again: the `loading` of the Button. */
  trying: ComputedRef<boolean>
}

/** Of one read, or of all a page shows with one notice for them. */
export function useFailure(...reads: readonly Read[]): Failure {
  const each = reads.map((read) => {
    const failure = shallowRef(read.error.value)
    let fresh = false
    watch([read.error, read.stale, 'items' in read ? read.items : read.data], ([error, stale, rows], [, , before]) => {
      fresh = error === undefined && (fresh || rows !== before)
      if (error !== undefined || (fresh && !stale)) failure.value = error
    })
    return { failure, error: read.error }
  })
  const failed = computed(() => each.filter(({ failure }) => failure.value !== undefined))
  return { failure: computed(() => failed.value[0]?.failure.value), trying: computed(() => failed.value.length > 0 && failed.value.every(({ error }) => error.value === undefined)) }
}
