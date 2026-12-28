// Whether the screen is at least so wide, for a view that is another one on a phone, not a narrower one.
import { onScopeDispose, readonly, ref, type Ref } from 'vue'

export function useWide(from: string): Readonly<Ref<boolean>> {
  const media = matchMedia(`(min-width: ${from})`)
  const wide = ref(media.matches)
  const follow = (): void => { wide.value = media.matches }
  media.addEventListener('change', follow)
  onScopeDispose(() => media.removeEventListener('change', follow))
  return readonly(wide)
}
