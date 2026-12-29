// Who was ticked when somebody left the list for the page of one of them: on the way back they still are. Whoever goes
// anywhere else meanwhile has given them up, and so has a reload.
import { onScopeDispose, ref, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
// In a project: import type { Customer } from '@/api/api'
import type { Customer } from '@/fake/api'
import type { TableKey } from '../../ui/Table/Table.vue'
import { detailName } from './customers.list'

let kept: { path: string; keys: TableKey[]; rows: Customer[] } | undefined

/** `known`: the rows that were on screen, by id. Those of the ticked ones come back with them: they may stand on another page. */
export function useTicks(known: Map<string, Customer>): Ref<TableKey[]> {
  const { path } = useRoute()
  const back = kept?.path === path ? kept : undefined
  kept = undefined
  for (const row of back?.rows ?? []) known.set(row.id, row)
  const selected = ref<TableKey[]>(back?.keys ?? [])
  let left = false
  const router = useRouter()
  const end = router.afterEach((to) => {
    if (to.name === detailName) {
      if (!left && selected.value.length > 0) kept = { path, keys: [...selected.value], rows: selected.value.flatMap(key => known.get(String(key)) ?? []) }
    } else if (left || to.path !== path) {
      if (to.path !== path) kept = undefined
      end()
    }
  })
  onScopeDispose(() => {
    left = true
    if (router.currentRoute.value.name !== detailName) end()
  })
  return selected
}
