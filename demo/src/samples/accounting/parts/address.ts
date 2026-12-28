// What a view shows stands in its address: tab, search, the open record. A link, a reload and Back
// bring the same back. A value that is the start value is left out: /invoices, not /invoices?tab=overdue.
// What else stands there belongs to another part of the page and stays.
import { reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/** `const at = useAddress('invoices', { tab: 'overdue', q: '' })`: read `at.tab`, set `at.tab`. */
export function useAddress<Start extends Record<string, string>>(view: string, start: Start): Record<keyof Start, string> {
  const route = useRoute()
  const router = useRouter()
  const wanted = (): Record<string, string> => Object.fromEntries(Object.entries(start).map(([key, value]) => {
    const given = route.query[key]
    return [key, typeof given === 'string' ? given : value]
  }))
  const at = reactive(wanted())
  watch(() => route.query, () => { if (route.name === view) Object.assign(at, wanted()) })
  watch(at, () => {
    if (route.name === view) void router.replace({ query: { ...Object.fromEntries(Object.entries(route.query).filter(([key]) => !(key in start))), ...Object.fromEntries(Object.entries(at).filter(([key, value]) => value !== start[key])) } })
  })
  return at as Record<keyof Start, string>
}
