// useTab: the active tab in the address, so that a link, a reload and the way back find the same
// view. The first tab is the plain address without the query.
import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter, type WritableComputedRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/**
 * `name` is the key in the query, `values` the tabs in their order; what the address holds beyond them
 * counts as the first. Choosing one replaces the address: the way back leaves the page and does not go
 * through every tab somebody looked at.
 */
export function useTab<Value extends string>(name: string, values: MaybeRefOrGetter<readonly Value[]>): WritableComputedRef<Value> {
  const route = useRoute()
  const router = useRouter()
  let here = route.matched.at(-1)
  const read = (): Value => toValue(values).find(value => value === route.query[name]) ?? toValue(values)[0]!
  // The choice counts at once; the address follows when the router is through.
  const chosen = shallowRef(read())
  // On the way to another page the query is gone, and this one keeps its tab until it has left.
  watch(() => [route.query[name], ...toValue(values)], () => {
    here ??= route.matched.at(-1)
    if (route.matched.at(-1) === here) chosen.value = read()
  })
  return computed({
    get: () => chosen.value,
    set: (value) => {
      chosen.value = value
      const { [name]: _, ...query } = route.query
      void router.replace({ query: value === toValue(values)[0] ? query : { ...query, [name]: value }, hash: route.hash })
    },
  })
}
