// A list and what is open from it beside it. The address says which one is open, so a link leads to it;
// on a phone, where only one of the two has room, the way back of the browser closes the open one.
import { computed, reactive, ref, watch, type ComputedRef, type WritableComputedRef } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import type { PaneName, Room } from '../../../../ui/Panes/panes'

export interface Beside {
  /** The one in the address; without one the last one looked at, at first the first. */
  current: ComputedRef<string | undefined>
  /** The one the list marks: with only the list on the screen, none before one has been open. */
  marked: ComputedRef<string | undefined>
  /** Only one of the two has room. */
  narrow: ComputedRef<boolean>
  /** For `v-model` of Panes. */
  pane: WritableComputedRef<PaneName>
  go: (id: string) => void
}

export function useBeside({ asked, ids, to, panes, stays = false }: {
  /** The one in the address. */
  asked: () => string | undefined
  /** All there are, in their order. */
  ids: () => readonly string[]
  /** The address of one of them, and of the list alone. */
  to: (id?: string) => RouteLocationRaw
  /** The template ref of the Panes. */
  panes: () => { room: Room } | null
  /** One that has left the list stays open until another one is chosen: what became of it is the news. */
  stays?: boolean
}): Beside {
  const router = useRouter()
  const narrow = computed(() => panes()?.room === 'narrow')
  const last = ref<string>()
  const visited = ref(false)
  watch(asked, (id) => { if (id !== undefined) [last.value, visited.value] = [id, true] }, { immediate: true })
  const seen = reactive(new Set<string>())
  watch(ids, (all) => { last.value ??= all[0]; for (const id of all) seen.add(id) }, { immediate: true })
  const current = computed(() => asked() ?? ([...(stays ? seen : ids())].includes(last.value ?? '') ? last.value : ids()[0]))
  const marked = computed(() => (narrow.value && !visited.value ? undefined : current.value))

  /** From one open to the next is no step of its own: Back leads to the list. */
  function go(id: string): void {
    if (id !== asked()) void router[narrow.value && asked() === undefined ? 'push' : 'replace'](to(id))
  }
  /** Where the person is while both stand side by side: that is not in the address. */
  const here = ref<PaneName>('list')
  const pane = computed<PaneName>({
    get: () => (narrow.value ? (asked() === undefined ? 'list' : 'main') : here.value),
    set(name) {
      here.value = name
      if (!narrow.value) return
      if (name === 'main') { if (current.value !== undefined) go(current.value) }
      else if (history.state?.back === router.resolve(to()).fullPath) router.back()
      else void router.replace(to())
    },
  })
  return { current, marked, narrow, pane, go }
}
