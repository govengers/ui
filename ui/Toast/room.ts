// How many toasts are on the screen at once. Three, on a phone two, and fewer where they are high (large
// text, a long reason, a phone on its side): together they never take more than most of the height, or
// the upper ones would stand outside, where nobody reads or closes them. One that is higher than what
// the keyboard of a phone leaves scrolls.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { onKeyboard } from '../modal'
import { visibleToasts } from './toast'

/** The part of the screen they may take. */
const most = 0.6

/** `waiting` is the length of the queue; `all` that the person asked for every one of them, in a list that scrolls. */
export function useRoom(host: Readonly<Ref<HTMLElement | null>>, waiting: () => number, all: Readonly<Ref<boolean>>): { room: Readonly<Ref<number>>; tall: Readonly<Ref<boolean>> } {
  const narrow = matchMedia('(max-width: 48rem)')
  const usual = ref(visibleToasts)
  const fits = ref(visibleToasts)
  const tall = ref(false)
  let covered = 0
  function start(): void {
    usual.value = narrow.matches ? 2 : visibleToasts
    fits.value = visibleToasts
  }
  /** One less at a time: the next look is at what is left. */
  function look(): void {
    const box = host.value
    if (!box) return
    const list = box.querySelector('.ui-toast__list')
    const height = box.offsetHeight + (list ? list.scrollHeight - list.clientHeight : 0)
    const seen = window.innerHeight - covered
    if (!all.value && height > seen * most) fits.value = Math.max(1, Math.min(fits.value, usual.value, waiting()) - 1)
    // With its distance to both edges.
    tall.value = height > seen - 32
  }
  function again(): void {
    start()
    void nextTick(look)
  }
  start()
  const size = new ResizeObserver(look)
  let offKeyboard = (): void => undefined
  onMounted(() => {
    if (host.value) size.observe(host.value)
    offKeyboard = onKeyboard((now) => {
      if (now === covered) return
      covered = now
      again()
    })
  })
  // Those that were too high have gone.
  watch(() => waiting() <= 1, start)
  narrow.addEventListener('change', again)
  window.addEventListener('resize', again)
  onBeforeUnmount(() => {
    size.disconnect()
    offKeyboard()
    narrow.removeEventListener('change', again)
    window.removeEventListener('resize', again)
  })
  return { room: computed(() => Math.min(usual.value, fits.value)), tall }
}
