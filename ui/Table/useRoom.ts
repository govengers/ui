import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** What the table finds out about its room: it alone knows how wide its columns came out. */
export function useRoom(root: Ref<HTMLElement | null>, box: Ref<HTMLElement | null>) {
  /** How wide the table is itself, in rem. */
  const width = ref(Infinity)
  const px = ref(Infinity)
  /** The columns need more than there is, so the box scrolls. Only then: a box that scrolls holds the head in itself. */
  const wide = ref(false)
  /** What is not in sight at its two sides. */
  const scrolled = ref(false)
  const more = ref(false)
  /** What the buttons at the end of the narrow rows take of it, the widest one: a menu or a word. */
  const acts = ref<string>()

  /** What stays at the side while the box scrolls: up to the end of the names. */
  const beside = ref<string>()

  /** Also while it is scrolled. Snapping may leave a part of a pixel at either side. */
  function look(): void {
    const { scrollLeft, scrollWidth, clientWidth } = box.value!
    scrolled.value = Math.abs(scrollLeft) > 1
    more.value = wide.value && Math.abs(scrollLeft) + clientWidth < scrollWidth - 1
  }

  function measure(): void {
    // Not on the screen, in a closed tab: nothing to go by.
    if (!root.value?.clientWidth || !box.value) return
    px.value = root.value.clientWidth
    width.value = px.value / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
    wide.value = box.value.querySelector('table')!.offsetWidth > box.value.clientWidth + 1
    look()
    const heads = [...box.value.querySelectorAll<HTMLElement>('thead th')]
    beside.value = wide.value ? `${heads.slice(0, heads.findIndex((head) => head.dataset['first'] !== undefined) + 1).reduce((sum, head) => sum + head.offsetWidth, 0)}px` : undefined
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
  return { width, px, wide, acts, beside, scrolled, more, look }
}
