// How much room there is. Panes decides for itself what stands beside what; this file tells the rest of the
// application: the frame hides the tabs of a phone while a conversation is open, the list has rows to pull.
import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

/** A list and a conversation beside it, in rem: the sizes that CatchUp.vue gives to Panes. */
export const sizes = { list: 22, talk: 26 } as const
/** Below this, words on the Buttons of a conversation leave its title no room, in rem. */
export const tight = 34

/** One pane at a time: a phone. */
export const alone = ref(false)

/** The width of an element in rem, 0 before it is drawn. */
export function useWidth(element: () => Element | null | undefined): Ref<number> {
  const width = ref(0)
  let observer: ResizeObserver | undefined
  function measure(): void {
    width.value = (element()?.clientWidth ?? 0) / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
  }
  onMounted(() => {
    const box = element()
    if (!box || typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(measure)
    observer.observe(box)
    measure()
  })
  onBeforeUnmount(() => observer?.disconnect())
  return width
}

/** Keeps `alone` for as long as the view is there. */
export function useRoom(view: () => Element | null | undefined): Ref<boolean> {
  // The view has no width before it is drawn: the window is a good first guess and saves a jump.
  alone.value = window.innerWidth / 16 < sizes.list + sizes.talk
  const width = useWidth(view)
  watch(width, (rem) => { if (rem > 0) alone.value = rem < sizes.list + sizes.talk })
  return alone
}

/** An open conversation covers the whole phone, the bar of the frame, too. It does so until it has slid out again. */
export function useCover(open: () => boolean): Ref<boolean> {
  const covers = ref(open())
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(open, (now) => {
    clearTimeout(timer)
    if (now) covers.value = true
    else timer = setTimeout(() => { covers.value = false }, 350) // a little longer than --ui-duration-slow
  }, { flush: 'sync' })
  onBeforeUnmount(() => clearTimeout(timer))
  return covers
}
