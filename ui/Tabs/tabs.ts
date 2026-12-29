// useTab: the active tab in the address, so that a link, a reload and the way back find the same
// view. The first tab is the plain address without the query.
import { computed, toValue, type MaybeRefOrGetter, type WritableComputedRef } from 'vue'
import { useAddress } from '../address'

/** What ties a tab to its panel. A value may have a space in it, an id may not: `aria-labelledby` would take it for two. */
export const tabId = (tabs: string, value: string): string => `${tabs}-tab-${encodeURIComponent(value)}`

/**
 * `name` is the key in the query, `values` the tabs in their order; what the address holds beyond them
 * counts as the first. Choosing one replaces the address: the way back leaves the page and does not go
 * through every tab somebody looked at.
 */
export function useTab<Value extends string>(name: string, values: MaybeRefOrGetter<readonly Value[]>): WritableComputedRef<Value> {
  const { query, write } = useAddress()
  return computed({
    get: () => toValue(values).find(value => value === query.value[name]) ?? toValue(values)[0]!,
    set: (value) => write({ [name]: value === toValue(values)[0] ? undefined : value }),
  })
}
