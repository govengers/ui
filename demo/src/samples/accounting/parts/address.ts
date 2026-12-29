// What a view shows stands in its address: tab, search, the open record. A link, a reload and Back
// bring the same back. A value that is the start value is left out: /invoices, not /invoices?tab=overdue.
// What else stands there belongs to another part of the page and stays.
import { computed, reactive, watch, type WritableComputedRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { PaneName, Room } from '../../../../../ui/Panes/panes'

/** The record that stands open. In a drawer opening it is a step, and Back takes that step back; in Panes (`room`) only on a phone, where it is a page of its own. */
export interface Opens<Key> { key: Key; room?: () => Room | undefined }

/** `const at = useAddress('invoices', { tab: 'overdue', id: '' }, { key: 'id' })`: read `at.tab`, set `at.tab`. */
export function useAddress<Start extends Record<string, string>>(view: string, start: Start, opens?: Opens<keyof Start>): Record<keyof Start, string> {
  const route = useRoute()
  const router = useRouter()
  const wanted = (): Record<string, string> => Object.fromEntries(Object.entries(start).map(([key, value]) => {
    const given = route.query[key]
    return [key, typeof given === 'string' ? given : value]
  }))
  const at = reactive(wanted())
  watch(() => route.query, () => { if (route.name === view) Object.assign(at, wanted()) })
  watch(at, () => {
    if (route.name !== view) return
    const to = { query: { ...Object.fromEntries(Object.entries(route.query).filter(([key]) => !(key in start))), ...Object.fromEntries(Object.entries(at).filter(([key, value]) => value !== start[key])) } }
    const key = String(opens?.key)
    const was = opens && (!opens.room || opens.room() === 'narrow') ? route.query[key] !== undefined : undefined
    const is = at[key] !== start[key]
    if (was === false && is) void router.push(to)
    else if (was === true && !is && router.resolve(to).fullPath === (history.state as { back?: string } | null)?.back) router.back()
    else void router.replace(to)
  })
  return at as Record<keyof Start, string>
}

/** The model of Panes for such a record: on a phone the address says which pane is seen. `current` is what stands open when it says nothing. */
export function paneOf<Key extends string>(at: Record<Key, string>, { key, room }: Opens<Key>, current: () => string | undefined): WritableComputedRef<PaneName> {
  return computed({
    get: () => (at[key] === '' ? 'list' : 'main'),
    set: (name) => {
      if (name === 'main') at[key] ||= current() ?? ''
      else if (room?.() === 'narrow') at[key] = ''
    },
  })
}
