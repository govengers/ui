// The order, the search, the page and its size in the address, both ways: what a person changes in the list is
// written there, and a link, the way back or the menu changes the list.
import { nextTick, onMounted, watch, type Ref } from 'vue'
import { useAddress } from '../../address'
import type { TableSort } from '../../Table/Table.vue'
import { patchOf, stateOf, type ListState } from './searchTable'

export interface ListRefs {
  sort: Ref<TableSort | null>
  search: Ref<string>
  /** undefined for a list without numbered pages. */
  page: Ref<number> | undefined
  size: Ref<number>
}

/** Call it in `setup`: `start` is what the address asks for now, `keep` ties the two together from then on. */
export function useListAddress(usual: () => Pick<ListState, 'sort' | 'size'>) {
  const { query, moved, write } = useAddress()
  const read = (): ListState => stateOf(query.value, usual())

  function keep({ sort, search, page, size }: ListRefs): void {
    const patch = () => patchOf({ sort: sort.value, search: search.value, page: page?.value ?? 1, size: size.value }, usual())
    // Over 0 while the list follows the address; so it is until it stands, for the filters come with their own setup.
    let following = 1
    /**
     * The page comes last: another search, order or filter begins at the first one, and the filters of the
     * page around the list follow the address a moment later than the list does. Until then nothing is written.
     */
    async function follow(): Promise<void> {
      const mine = ++following
      const to = read()
      sort.value = to.sort
      // Blanks search for nothing, and the address has none of them.
      if (to.search.trim() !== search.value.trim()) search.value = to.search
      size.value = to.size
      await nextTick()
      await nextTick()
      if (mine !== following) return
      if (page) page.value = to.page
      await nextTick()
      if (mine !== following) return
      following = 0
      // What the address had and means nothing: a page of letters, the usual order.
      write(patch())
    }
    onMounted(follow)
    watch(moved, follow)
    watch(patch, (now) => {
      if (following === 0) write(now)
    })
  }
  return { start: read(), keep }
}
