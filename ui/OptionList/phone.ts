// Whether a list opens as a sheet from the bottom: a long one on a phone, where it would cover the
// field it belongs to. The width is the one at which Sheet comes from the bottom.
import { onMounted, onScopeDispose, ref, watch, type Ref } from 'vue'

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

/** Decided while the list is closed: a phone that is turned keeps the sheet it has, and its search field. */
export function useSheet(open: Readonly<Ref<boolean>>, long: () => boolean): Readonly<Ref<boolean>> {
  const phone = usePhone()
  const sheet = ref(false)
  watch(() => (open.value ? sheet.value : phone.value && long()), (now) => (sheet.value = now), { immediate: true, flush: 'sync' })
  return sheet
}
