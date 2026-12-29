// slide: rows go to their new places, so that the eye can follow. Called right before the change. Not a
// TransitionGroup: that one measures every row whenever anything is drawn, so with two hundred lines every
// digit cost a tenth of a second. Not `useRows`: it keeps the row with the focus in its place and scrolls
// the page for that, which is right in a list that changes by itself and wrong for a line that is moved.
import { nextTick } from 'vue'

/** More rows than this are too many to follow by eye. */
const followed = 50

export function slideRows(list: HTMLElement | null): void {
  if (!list || list.childElementCount > followed) return
  // Counted from the list: the page may scroll meanwhile.
  const places = (): Map<HTMLElement, { top: number; height: number }> => {
    const { top } = list.getBoundingClientRect()
    return new Map(([...list.children] as HTMLElement[]).map((row) => [row, row.getBoundingClientRect()] as const).map(([row, box]) => [row, { top: box.top - top, height: box.height }]))
  }
  const before = places()
  // The change is not even queued yet: one tick for that, one for the page to draw it.
  void Promise.resolve().then(() => nextTick(() => {
    const moved: { row: HTMLElement; how: 'ui-list-move' | 'ui-list-enter-active' }[] = []
    for (const [row, { top }] of places()) {
      const was = before.get(row)
      // It was in somebody's hand, and has landed there already.
      if (was?.height === 0 || was?.top === top) continue
      row.style.transition = 'none'
      if (was) row.style.transform = `translateY(${was.top - top}px)`
      else row.style.opacity = '0'
      moved.push({ row, how: was ? 'ui-list-move' : 'ui-list-enter-active' })
    }
    void list.offsetHeight
    for (const { row, how } of moved) {
      row.classList.add(how)
      for (const property of ['transition', 'transform', 'opacity']) row.style.removeProperty(property)
      row.addEventListener('transitionend', () => row.classList.remove(how), { once: true })
    }
  }))
}
