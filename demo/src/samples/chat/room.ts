// Whether there is room for two regions beside each other, or one is the screen. The view on the
// screen measures itself; the frame asks, too, because an open conversation hides the tabs of a phone.
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** The least for a list and a conversation, in rem. */
const least = 40

/** From here on there is room for words on the Buttons of a conversation beside the list, in rem. */
const wide = 56

/** One region at a time. */
export const alone = ref(false)
/** Icons in place of words at the head of a conversation. */
export const tight = ref(false)

function set(rem: number): void {
  alone.value = rem < least
  tight.value = rem < wide
}

export function useRoom(view: Readonly<Ref<HTMLElement | null>>): Ref<boolean> {
  // The view has no width before it is drawn: the window is a good first guess and saves a jump.
  set(window.innerWidth / 16)
  let observer: ResizeObserver | undefined
  const measure = (): void => {
    const width = view.value?.clientWidth ?? 0
    if (width > 0) set(width / parseFloat(getComputedStyle(document.documentElement).fontSize))
  }
  onMounted(() => {
    if (view.value === null || typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(measure)
    observer.observe(view.value)
    measure()
  })
  onBeforeUnmount(() => observer?.disconnect())
  return alone
}
