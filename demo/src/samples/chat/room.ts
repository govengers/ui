// How much room there is. Panes decides for itself what stands beside what; this file tells the rest of the
// application: where the list of conversations stands, and when a row can be pulled aside.
import { computed, onBeforeUnmount, onMounted, readonly, ref, watch, type Ref } from 'vue'

/** A list and a conversation beside it, in rem: the sizes that CatchUp.vue gives to Panes. */
export const sizes = { list: 22, talk: 26 } as const
/** Below this, words on the Buttons of a conversation leave its title no room, in rem. */
export const tight = 34

/** Tabs at the bottom instead of a column: the frame has no place for the list of conversations. */
export function usePhone(): Readonly<Ref<boolean>> {
  const media = matchMedia('(max-width: 48rem)')
  const phone = ref(media.matches)
  const follow = (): void => { phone.value = media.matches }
  media.addEventListener('change', follow)
  onBeforeUnmount(() => media.removeEventListener('change', follow))
  return readonly(phone)
}

/** The width of an element in rem, 0 before it is drawn. `comes` is its reference, where it comes and goes. */
export function useWidth(element: () => Element | null | undefined, comes?: Readonly<Ref<unknown>>): Ref<number> {
  const width = ref(0)
  let observer: ResizeObserver | undefined
  function measure(): void {
    width.value = (element()?.clientWidth ?? 0) / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
  }
  function follow(): void {
    observer?.disconnect()
    const box = element()
    if (!box) width.value = 0
    if (!box || typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(measure)
    observer.observe(box)
    measure()
  }
  onMounted(follow)
  if (comes) watch(comes, follow, { flush: 'post' })
  onBeforeUnmount(() => observer?.disconnect())
  return width
}

/** Whether a view is narrower than this, in rem: its panes do not fit beside each other. */
export function useNarrower(view: () => Element | null | undefined, least: number): Ref<boolean> {
  // The view has no width before it is drawn: the window is a good first guess and saves a jump.
  const narrower = ref(window.innerWidth / 16 < least)
  const width = useWidth(view)
  watch(width, (rem) => { if (rem > 0) narrower.value = rem < least })
  return narrower
}
/** Whether Catch up has room for one pane at a time only. */
export const useAlone = (view: () => Element | null | undefined): Ref<boolean> => useNarrower(view, sizes.list + sizes.talk)

/** Whether an element is as wide as the screen of a phone: an open conversation covers the frame there, with all that stands in it. */
export function useCovers(element: () => Element | null | undefined): Readonly<Ref<boolean>> {
  const phone = usePhone()
  const width = useWidth(element)
  return computed(() => phone.value && width.value > 0 && width.value * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) >= document.documentElement.clientWidth - 1)
}
