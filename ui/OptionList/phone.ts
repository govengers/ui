// Whether the screen is a phone's, by the width at which Sheet comes from the bottom.
import { onMounted, onScopeDispose, ref, type Ref } from 'vue'

export function usePhone(): Readonly<Ref<boolean>> {
  const phone = ref(false)
  let query: MediaQueryList | undefined
  const read = (): void => void (phone.value = query?.matches ?? false)
  onMounted(() => {
    query = matchMedia('(max-width: 48rem)')
    query.addEventListener('change', read)
    read()
  })
  onScopeDispose(() => query?.removeEventListener('change', read))
  return phone
}
