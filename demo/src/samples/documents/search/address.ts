// A search is an address: its words, its filters, its time. So a saved one is a link, and so is a new
// document that fits one (world/calls/post.ts names it by its id, ?saved=).
import type { RouteLocationRaw } from 'vue-router'
import { toQuery, type FacetClause } from '../../../../../ui/blocks/FacetFilter/facets'
import { toQuery as rangeToQuery } from '../../../../../ui/blocks/RangePicker/range'
import type { SavedSearch } from '../model/types'

/** The key of the RangePicker in the address. */
export const rangeKey = 't'
export function searchPlace({ query, where }: Pick<SavedSearch, 'query' | 'where'> = { query: '', where: [] }): RouteLocationRaw {
  const date = where.find(({ key }) => key === 'date')?.days
  return { name: 'search', query: { ...(query === '' ? {} : { q: query }), ...toQuery(where.filter(({ key }) => key !== 'date') as FacetClause[]), ...(date ? { [rangeKey]: rangeToQuery(date) } : {}) } }
}
