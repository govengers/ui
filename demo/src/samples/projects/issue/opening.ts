// Where a press on an issue leads on a page that is about something else: with room the issue opens on
// that page and stands in its address, on a phone it is a page of its own. The page provides it, its
// lists take their links from here and say which issues they show, for the steps from one to the next. A link names
// its list where an issue may stand in two.
import { computed, inject, onScopeDispose, provide, ref, shallowReactive, watch, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { useAddress } from '../../../../../ui/address'
import { walkOf, type Walk } from '../../../../../ui/blocks/DetailDrawer/walk'
import { to as page } from '../areas'

/** A list of issues on the page. */
export interface Shown {
  /** Its ids, in their order. */
  ids: () => readonly string[]
  /** Gives the focus to a row. */
  focus?: (id: string) => void
  /** It goes with the list the page is about, whose steps count first; the links that name it, `to(id, beside)`, go through this one. */
  beside?: string
}
export interface Opening {
  open: Ref<string | null>
  to: (id: string, beside?: string) => RouteLocationRaw
  shows: (list: Shown) => void
  walk: ComputedRef<Walk>
}

const key: InjectionKey<Opening> = Symbol('opening')

export function provideOpening(asPage: () => boolean): Opening {
  const { query } = useAddress()
  const open = ref<string | null>(null)
  const lists = shallowReactive<Shown[]>([])
  /** The list one goes on in: an issue may stand in two, and a step does not lead from one into the other. */
  let from: Shown | undefined
  const listOf = (id: string | null): Shown | undefined => (id === null ? undefined : [...from ? [from] : [], ...lists.filter(({ beside }) => beside !== undefined && beside === query.value['among']), ...lists].find(({ ids }) => ids().includes(id)))
  /** The one it was opened with, and the one that was open last: only after a step the focus has to follow. */
  let first: string | null = null
  let last: string | null = null
  watch(open, (now, before) => {
    if (before === null) first = now
    if (now === null) from = undefined
    if (now !== null) last = now
  }, { flush: 'sync' })

  const opening: Opening = {
    open,
    to: (id, among) => (asPage() ? page('issue', { params: { id } })! : { query: { ...query.value, item: id, among }, replace: open.value !== null }),
    shows(list) {
      if (list.beside) lists.push(list)
      else lists.unshift(list)
      onScopeDispose(() => lists.splice(lists.indexOf(list), 1))
    },
    walk: computed(() => {
      const list = listOf(open.value)
      return {
        ...walkOf(list?.ids() ?? [], open.value, (id) => { from = list; open.value = String(id) }),
        focus: () => { if (last !== null && last !== first) listOf(last)?.focus?.(last) },
      }
    }),
  }
  provide(key, opening)
  return opening
}

export function useOpening(): Opening {
  const opening = inject(key, undefined)
  if (opening === undefined) throw new Error('useOpening() found none: call provideOpening() in the page')
  return opening
}
