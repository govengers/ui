// What the Desk shows and which row is chosen. Both stand in the address: ?item=A-322&find=nordkai.
import { computed, type ComputedRef, type Ref } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import type { Id } from '../model'
import { deskOf, namesIn, type Desk, type DeskRow } from '../rules/desk'
import { find, get } from '../rules/tables'
import { useStore } from '../store'
import { useWords } from '../parts/words'

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export interface DeskChoice {
  desk: ComputedRef<Desk>
  /** All rows in the order they stand. */
  rows: ComputedRef<DeskRow[]>
  chosen: ComputedRef<DeskRow | undefined>
  search: Ref<string>
  to(id: Id | null): RouteLocationRaw
  choose(id: Id | null): Promise<unknown>
}

/** `first`: without a row in the address the first one is shown (where list and request stand side by side). */
export function useDesk(first: Readonly<Ref<boolean>>): DeskChoice {
  const route = useRoute()
  const router = useRouter()
  const { state } = useStore()
  const { now } = useWords()

  const search = computed({
    get: () => String(route.query['find'] ?? ''),
    set: (text) => void router.replace({ query: { ...route.query, find: text === '' ? undefined : text } }),
  })
  const desk = computed<Desk>(() => {
    const all = deskOf(state.value, now.value.getTime())
    const words = plain(search.value).split(/\s+/).filter(Boolean)
    if (words.length === 0) return all
    const holds = (row: DeskRow): boolean => {
      const names = state.value.requests.filter((request) => (row.request === null ? request.run === row.run.id : request === row.request)).flatMap(namesIn)
      const text = plain([row.title, row.agent.name, row.run.title, row.run.line, row.run.id, ...names].join(' '))
      return words.every((word) => text.includes(word))
    }
    return { yours: all.yours.filter(holds), working: all.working.filter(holds), finished: all.finished.filter(holds) }
  })
  const rows = computed(() => [...desk.value.yours, ...desk.value.working, ...desk.value.finished])

  /** A row that has left the list (decided, from a link) is still shown when the address names it. */
  function rowOf(id: Id): DeskRow | undefined {
    const there = rows.value.find((row) => row.id === id)
    if (there !== undefined) return there
    const request = find(state.value, 'requests', id)
    const run = find(state.value, 'runs', request?.run ?? id)
    return run === undefined ? undefined : { id, run, request: request ?? null, key: id, agent: get(state.value, 'agents', run.agent), title: run.title, amount: null }
  }
  const chosen = computed(() => {
    const id = route.query['item']
    // What somebody has opened stays while they search. What came up by itself goes with the list: a yes is never offered to what the search has not found.
    return (typeof id === 'string' ? rowOf(id) : undefined) ?? (first.value ? rows.value[0] : undefined)
  })
  // Beside the list a choice is no step worth going back to; on a phone the request is a screen of its own.
  const to = (id: Id | null): RouteLocationRaw => ({ query: { ...route.query, item: id ?? undefined }, replace: first.value })
  return { desk, rows, chosen, search, to, choose: (id) => router.push(to(id)) }
}
