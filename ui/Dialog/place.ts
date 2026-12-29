// Where a dialog stands: in the middle of the screen, or over the sheet it was opened from, where the
// person looks and the pointer is. Its upper edge stays where it was when it opened: an error, a longer
// list, the next step make it grow downwards, so the line one reads and the field one types in do not
// move; only what would leave the screen goes up. When the screen changes it takes its place again.
import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { modalUnder, onKeyboard } from '../modal'

/** The least room under it, in px. */
const gap = 32

/** `free` says whether it has a place of its own at all: not as a preview, and not on a phone, where the bottom edge holds it. */
export function usePlace(dialog: Readonly<Ref<HTMLElement | null>>, free: () => boolean): void {
  let top: number | undefined
  let covered = 0
  function stand(): void {
    const box = dialog.value
    if (!box) return
    if (!free() || box.offsetHeight === 0) {
      top = undefined
      return void box.style.removeProperty('margin')
    }
    const room = window.innerHeight - covered - box.offsetHeight
    top ??= room / 2
    const sheet = modalUnder(box)
    const beside = sheet && /left|right/.test(sheet.dataset['side'] ?? '') ? sheet.offsetWidth - box.offsetWidth : -1
    box.style.margin = `${Math.round(Math.min(top, Math.max(room / 2, room - gap)))}px auto auto ${beside >= gap ? `${Math.round(sheet!.offsetLeft + beside / 2)}px` : 'auto'}`
  }
  const size = new ResizeObserver(stand)
  let offKeyboard = (): void => undefined
  onMounted(() => {
    if (dialog.value) size.observe(dialog.value)
    offKeyboard = onKeyboard((now) => {
      covered = now
      top = undefined
      stand()
    })
  })
  onBeforeUnmount(() => {
    size.disconnect()
    offKeyboard()
  })
}
