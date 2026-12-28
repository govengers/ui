// A pane that shows what is happening stays at its end while the reader is there. Whoever has scrolled up
// reads something, and nothing pulls them away; Activity's own Button leads back.
import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/** The nearest box around `inside` that scrolls. `starts`: whether it begins at the end, too. */
export function useFollow(inside: Readonly<Ref<HTMLElement | null>>, starts: () => boolean): void {
  let box: HTMLElement | null = null
  let watching: ResizeObserver | undefined
  let there = false
  const near = 48
  const look = (): void => { if (box) there = box.scrollHeight - box.scrollTop - box.clientHeight < near }
  const go = (): void => { if (box && there) box.scrollTop = box.scrollHeight }
  onMounted(() => {
    box = inside.value?.closest<HTMLElement>('[data-pane]') ?? null
    if (box === null) return
    there = starts()
    go()
    box.addEventListener('scroll', look, { passive: true })
    watching = new ResizeObserver(go)
    watching.observe(inside.value!)
  })
  onBeforeUnmount(() => {
    watching?.disconnect()
    box?.removeEventListener('scroll', look)
  })
}
