// How many toasts are on the screen at once. Three, on a phone two, and fewer where they are high (large
// text, a long reason, a phone on its side): together they never take more than most of the height, or
// the upper ones would stand outside, where nobody reads or closes them.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue'
import { visibleToasts } from './toast'

/** The part of the screen they may take. */
const most = 0.6

/** `waiting` is the length of the queue; `all` that the person asked for every one of them, in a list that scrolls. */
export function useRoom(host: Readonly<Ref<HTMLElement | null>>, waiting: () => number, all: Readonly<Ref<boolean>>): ComputedRef<number> {
  const narrow = matchMedia('(max-width: 48rem)')
  const usual = ref(visibleToasts)
  const fits = ref(visibleToasts)
  function start(): void {
    usual.value = narrow.matches ? 2 : visibleToasts
    fits.value = visibleToasts
  }
  /** One less at a time: the next look is at what is left. */
  function look(): void {
    if (!all.value && host.value && host.value.offsetHeight > window.innerHeight * most) fits.value = Math.max(1, Math.min(fits.value, usual.value, waiting()) - 1)
  }
  function again(): void {
    start()
    void nextTick(look)
  }
  start()
  const size = new ResizeObserver(look)
  onMounted(() => { if (host.value) size.observe(host.value) })
  // Those that were too high have gone.
  watch(() => waiting() <= 1, start)
  narrow.addEventListener('change', again)
  window.addEventListener('resize', again)
  onBeforeUnmount(() => {
    size.disconnect()
    narrow.removeEventListener('change', again)
    window.removeEventListener('resize', again)
  })
  return computed(() => Math.min(usual.value, fits.value))
}
