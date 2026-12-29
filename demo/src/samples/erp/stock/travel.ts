// What was moved goes the way it went: the quantity leaves its place and lands in the other one.
// Nothing moves where motion is reduced, or where one of the two is not on the screen.
import { tempoOf } from '../../../../../ui/tempo'

export function travel(from: Element | null, to: Element | null, text: string): void {
  const tempo = from && tempoOf(from, '--ui-duration-slow')
  if (!to || !tempo) return
  const [start, end] = [from.getBoundingClientRect(), to.getBoundingClientRect()]
  const box = Object.assign(document.createElement('span'), { textContent: text, className: 'stock-travels' })
  box.setAttribute('aria-hidden', 'true')
  Object.assign(box.style, { insetInlineStart: 'auto', left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` })
  document.body.append(box)
  const way = box.animate([{ translate: '0 0' }, { translate: `${end.left - start.left}px ${end.top - start.top}px` }], tempo)
  way.finished.finally(() => box.remove()).catch(() => undefined)
}
