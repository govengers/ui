// On the way from one record to the next a read keeps what it had, so that nothing flashes. When the next one is
// refused, what is left is somebody else's: it must not stand under the new name.
import { computed, ref, shallowRef, watch, type ComputedRef, type Ref } from 'vue'

interface Read<Data, Failure = unknown> { data: Readonly<Ref<Data | undefined>>; error: Readonly<Ref<Failure>> }

/** The data of a read about `id`: the one before while this one is on its way, none once this one was refused. */
export function useOwn<Data>({ data, error }: Read<Data>, id: () => string): ComputedRef<Data | undefined> {
  let of = id()
  const foreign = ref(false)
  watch(data, () => { of = id(); foreign.value = false }, { flush: 'sync' })
  watch(error, (refusal) => { if (refusal && of !== id()) foreign.value = true }, { flush: 'sync' })
  return computed(() => (foreign.value ? undefined : data.value))
}

/**
 * The next record (`id`) was asked for and the one before (`seen`) still stands there: it can be read, but nothing is done
 * with it any more. `passing` from the first moment, for whoever would run something; `late` once it takes long enough to be
 * told: actions that go pale and come back with every step only blink.
 */
export function usePassing(seen: () => string | undefined, id: () => string): { passing: ComputedRef<boolean>; late: Readonly<Ref<boolean>> } {
  const passing = computed(() => seen() !== undefined && seen() !== id())
  const late = ref(false)
  watch(passing, (now, _, onCleanup) => {
    late.value = false
    if (!now) return
    const timer = setTimeout(() => { late.value = true }, 400)
    onCleanup(() => clearTimeout(timer))
  })
  return { passing, late }
}

interface Beside<Data, Failure> { data: ComputedRef<Data | undefined>; error: ComputedRef<Failure | undefined>; loading: ComputedRef<boolean> }

/**
 * A read about `id` that stands beside the record `seen`, the one on the screen. Which of the two comes first is not
 * up to the page: what is about the next one waits for its name, and under that name nothing stands that is about
 * somebody else.
 */
export function useBeside<Data, Failure>({ data, error }: Read<Data, Failure>, id: () => string, seen: () => string): Beside<Data, Failure> {
  const kept = shallowRef(new Map<string, Data | undefined>([[id(), data.value]]))
  // After the reads have heard of another id: before that, what they hold is still about the last one.
  watch(data, (now) => { kept.value = new Map([[seen(), kept.value.get(seen())], [id(), now]]) }, { flush: 'post' })
  const shown = computed(() => kept.value.get(seen()))
  const refused = computed(() => (seen() === id() ? error.value : undefined))
  return { data: shown, error: refused, loading: computed(() => shown.value === undefined && refused.value === undefined) }
}
