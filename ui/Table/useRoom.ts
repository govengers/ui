import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** What the table finds out about its room: it alone knows how wide its columns came out. */
export function useRoom(root: Ref<HTMLElement | null>, box: Ref<HTMLElement | null>) {
  /** How wide the table is itself, in rem. */
  const width = ref(Infinity)
  /** The columns need more than there is, so the box scrolls. Only then: a box that scrolls holds the head in itself. */
  const wide = ref(false)
  /** What the buttons at the end of the narrow rows take of it, the widest one: a menu or a word. */
  const acts = ref<string>()

  function measure(): void {
    // Not on the screen, in a closed tab: nothing to go by.
    if (!root.value?.clientWidth || !box.value) return
    width.value = root.value.clientWidth / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
    wide.value = box.value.querySelector('table')!.offsetWidth > box.value.clientWidth + 1
    const cells = [...box.value.querySelectorAll<HTMLElement>('.ui-table__row > .ui-table__actions')]
    acts.value = cells.length > 0 ? `${Math.max(...cells.map((cell) => cell.offsetWidth))}px` : undefined
  }

  let observer: ResizeObserver | undefined
  onMounted(() => {
    // Once before the first frame: columns that go because of what the observer saw would set it off again.
    measure()
    observer = new ResizeObserver(measure)
    observer.observe(box.value!)
    observer.observe(box.value!.querySelector('table')!)
  })
  onBeforeUnmount(() => observer?.disconnect())
  return { width, wide, acts }
}
