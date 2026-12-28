// Whether the screen is at least so wide, for a view that is another one on a phone, not a narrower one.
import type { Ref } from 'vue'
import { useMedia } from '../../../../../ui/media'

export const useWide = (from: string): Readonly<Ref<boolean>> => useMedia(`(min-width: ${from})`)
