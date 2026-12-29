// A pane that is closed keeps what it showed until it is gone. In the moment somebody presses Back most
// pages have another record open, or none, and that one would leave the screen instead of the one they have
// read. So whatever changes in it on its way out changes behind a picture of how it was.
import { onBeforeUnmount, watch, type Ref } from 'vue'

/** Not twice in the page: ids, names, which would untick the original of a radio, and what others look something up by. */
const once = ['id', 'name', 'data-row', 'data-action', 'data-opens', 'data-page']

/** Hangs over the page and has a way out of its own; the Tooltip of the button that was pressed changes every time. */
const over = '[popover], dialog'

/** `closes`: the pane was seen, and is on its way out. */
export function useStays(pane: Readonly<Ref<HTMLElement | null>>, closes: () => boolean): void {
  let end: (() => void) | undefined
  // Before the page is drawn anew, and after.
  watch(closes, (now) => {
    end?.()
    const box = pane.value
    if (!now || !box) return
    const lay = pictureOf(box)
    let drop: (() => void) | undefined
    // Told after the drawing and before the screen shows it. Where nothing changes the pane goes as it is.
    const changes = new MutationObserver((all) => {
      if (all.every(({ target }) => (target instanceof Element ? target : target.parentElement)?.closest(`.ui-tooltip, ${over}`))) return
      changes.disconnect()
      drop = lay()
    })
    changes.observe(box.firstElementChild!, { subtree: true, childList: true, characterData: true, attributes: true })
    end = () => { changes.disconnect(); drop?.(); end = undefined }
  }, { flush: 'pre' })
  watch(closes, async (now) => {
    const mine = end
    if (!now || !mine) return
    const ways = pane.value?.getAnimations?.() ?? []
    // Nothing moves: it is out of sight already.
    if (ways.length > 0) await Promise.allSettled(ways.map(({ finished }) => finished))
    if (mine === end) mine()
  }, { flush: 'post' })
  onBeforeUnmount(() => end?.())
}

/** A picture of what is seen in the pane; answers with what lays it over the pane, and that with what takes it away. */
function pictureOf(pane: HTMLElement): () => () => void {
  const from = pane.firstElementChild!
  const copy = from.cloneNode(true) as Element
  const [was, now] = [[from, ...from.querySelectorAll('*')], [copy, ...copy.querySelectorAll('*')]]
  const scrolled: [Element, number, number][] = []
  for (const [index, element] of was.entries()) {
    const twin = now[index]!
    if (element.scrollTop !== 0 || element.scrollLeft !== 0) scrolled.push([twin, element.scrollLeft, element.scrollTop])
    // What cloneNode leaves out.
    if (element.localName === 'canvas' && (element as HTMLCanvasElement).width > 0 && (element as HTMLCanvasElement).height > 0) (twin as HTMLCanvasElement).getContext('2d')?.drawImage(element as HTMLCanvasElement, 0, 0)
    if (element.localName === 'select') (twin as HTMLSelectElement).selectedIndex = (element as HTMLSelectElement).selectedIndex
    for (const name of once) twin.removeAttribute(name)
  }
  for (const each of copy.querySelectorAll(over)) each.remove()
  const picture = document.createElement('div')
  picture.className = 'ui-pane__was'
  Object.assign(picture.style, { width: `${pane.clientWidth}px`, height: `${pane.clientHeight}px` })
  picture.append(copy)
  scrolled.push([picture, pane.scrollLeft, pane.scrollTop])
  return () => {
    // Over the part of the pane that is seen, wherever what has come into it is scrolled to.
    picture.style.insetBlockStart = `${pane.scrollTop}px`
    pane.append(picture)
    for (const [element, left, top] of scrolled) element.scrollTo({ left, top, behavior: 'instant' })
    return () => picture.remove()
  }
}
