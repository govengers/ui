// Whether a media query matches, as a ref: for what CSS alone cannot decide, a Sheet or a Popover.
import { onScopeDispose, readonly, ref, type Ref } from 'vue'

export function useMedia(query: string): Readonly<Ref<boolean>> {
  if (typeof matchMedia === 'undefined') return ref(false)
  const media = matchMedia(query)
  const matches = ref(media.matches)
  const follow = (): void => void (matches.value = media.matches)
  media.addEventListener('change', follow)
  onScopeDispose(() => media.removeEventListener('change', follow))
  return readonly(matches)
}

/** The width at which Dialog and Sheet come from the bottom, and the pieces turn to their phone layout. */
export const usePhone = (): Readonly<Ref<boolean>> => useMedia('(max-width: 48rem)')
