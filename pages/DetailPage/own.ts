// On the way from one record to the next a read keeps what it had, so that nothing flashes. When the next one is
// refused, what is left is somebody else's: it must not stand under the new name.
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'

interface Read<Data> { data: Readonly<Ref<Data | undefined>>; error: Readonly<Ref<unknown>> }

/** The data of a read about `id`: the one before while this one is on its way, none once this one was refused. */
export function useOwn<Data>({ data, error }: Read<Data>, id: () => string): ComputedRef<Data | undefined> {
  let of = id()
  const foreign = ref(false)
  watch(data, () => { of = id(); foreign.value = false }, { flush: 'sync' })
  watch(error, (refusal) => { if (refusal && of !== id()) foreign.value = true }, { flush: 'sync' })
  return computed(() => (foreign.value ? undefined : data.value))
}
