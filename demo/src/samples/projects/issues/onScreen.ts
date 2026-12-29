// Board and list stay alive while the other one, or another tab, is on the screen: what was begun there, a
// title half written or one that was refused, is there again when one comes back. Until then the page is not theirs.
import { computed, onActivated, onDeactivated, ref, watch, type ComputedRef } from 'vue'
import { useIssuesView, type IssueFilter } from './view'

export function useOnScreen(ids: () => string[]): { filter: ComputedRef<IssueFilter>; base: ComputedRef<IssueFilter> } {
  const view = useIssuesView()
  const on = ref(true)
  onActivated(() => { on.value = true })
  onDeactivated(() => { on.value = false })
  watch(() => (on.value ? ids() : undefined), (now) => { if (now) view.ids = now }, { immediate: true })
  /** What another tab asks for is not asked for here. */
  const kept = <T>(source: () => T): ComputedRef<T> => computed<T>((before) => (on.value || before === undefined ? source() : before))
  return { filter: kept(() => view.filter), base: kept(() => view.base) }
}
