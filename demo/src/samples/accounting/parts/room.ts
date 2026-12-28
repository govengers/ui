// A phone gets another arrangement, not a smaller one: other columns, the main action under the thumb.
import { onBeforeUnmount, ref, type Ref } from 'vue'

/** True on a screen narrower than 40rem, and it follows when somebody turns the phone. */
export function useNarrow(): Ref<boolean> {
  const query = matchMedia('(max-width: 39.99rem)')
  const narrow = ref(query.matches)
  const follow = ({ matches }: { matches: boolean }): void => { narrow.value = matches }
  query.addEventListener('change', follow)
  onBeforeUnmount(() => query.removeEventListener('change', follow))
  return narrow
}
