// What a page shows after its question changed: another team, another cycle. What was read before stays for
// a moment, so that nothing flickers; when the answer takes longer, or there is none, it goes, and the page says
// that it loads or why it cannot: the figures of one team never stand under the name of another.
import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'

/** Long enough for an answer that is quick, short enough that nobody has read the old figures as the new ones. */
const patience = 400

/** `data` as long as it answers what is asked; `asks` is the question, a text that changes with it. */
export function useSettled<Data>({ data, error }: { data: Readonly<Ref<Data | undefined>>; error: Readonly<Ref<unknown>> }, asks: () => string): ComputedRef<Data | undefined> {
  const waits = ref(false)
  const late = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = (): void => { clearTimeout(timer); timer = undefined }
  watch(asks, () => {
    stop()
    if (data.value === undefined) return
    waits.value = true
    timer = setTimeout(() => { late.value = true }, patience)
  }, { flush: 'sync' })
  watch(data, () => { stop(); waits.value = late.value = false }, { flush: 'sync' })
  onScopeDispose(stop)
  return computed(() => (waits.value && (late.value || error.value !== undefined) ? undefined : data.value))
}
