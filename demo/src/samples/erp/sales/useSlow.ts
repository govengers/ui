// True once something has gone on for longer than a blink: what is over before that is not worth a word.
import { onScopeDispose, ref, watch, type Ref } from 'vue'

export function useSlow(is: () => boolean, after = 300): Readonly<Ref<boolean>> {
  const slow = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(is, (now) => {
    clearTimeout(timer)
    if (now) timer = setTimeout(() => (slow.value = true), after)
    else slow.value = false
  }, { immediate: true })
  onScopeDispose(() => clearTimeout(timer))
  return slow
}
