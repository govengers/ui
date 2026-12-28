// The order, the page and the search of a list in the address, both ways: what a person changes in the list
// is written there, and a link, Back or the menu changes the list. The keys of others stay as they are.
import { nextTick, watch, type Ref } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import type { TableSort } from '../../Table/Table.vue'
import { movedTo, readQuery, writeQuery } from './searchTable'

export interface ListAddressState {
  sort: Ref<TableSort | null>
  search: Ref<string>
  /** undefined for a list without numbered pages. */
  page: Ref<number> | undefined
}

/** Call it in `setup`: `start` is what the address asks for now, `keep` ties the two together from then on. */
export function useListAddress() {
  const route = useRoute()
  const router = useRouter()
  const { path } = route

  function keep({ sort, search, page }: ListAddressState, defaultSort: () => TableSort | null): void {
    /** null when the address says what the list shows, or belongs to another page by now. */
    const toWrite = () => (route.path === path ? writeQuery(route.query, { sort: sort.value, page: page?.value ?? 1, search: search.value }, defaultSort()) : null)
    let following = false
    // First, so that the list has followed when the watch below compares. The page comes last, because
    // another search or order begins at the first one.
    watch(() => route.query, async (now, was) => {
      const to = toWrite() ? movedTo(now, was) : null
      if (!to) return
      following = true
      sort.value = to.sort ?? defaultSort()
      search.value = to.search ?? ''
      await nextTick()
      if (page) page.value = to.page ?? 1
      await nextTick()
      following = false
    })
    watch(toWrite, (query) => {
      if (query && !following) void router.replace({ query: query as LocationQueryRaw })
    })
  }

  return { start: readQuery(route.query), keep }
}
