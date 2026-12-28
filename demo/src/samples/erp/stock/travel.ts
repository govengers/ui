// What was moved goes the way it went: the quantity leaves its place and lands in the other one.
// Nothing moves where motion is reduced, or where one of the two is not on the screen.
export function travel(from: Element | null, to: Element | null, text: string): void {
  if (!(from instanceof HTMLElement) || !(to instanceof HTMLElement) || typeof from.animate !== 'function') return
  const style = getComputedStyle(from)
  if (Number(style.getPropertyValue('--ui-motion')) === 0) return
  const [start, end] = [from.getBoundingClientRect(), to.getBoundingClientRect()]
  const box = Object.assign(document.createElement('span'), { textContent: text, className: 'stock-travels' })
  box.setAttribute('aria-hidden', 'true')
  Object.assign(box.style, { insetInlineStart: 'auto', left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` })
  document.body.append(box)
  const way = box.animate([{ translate: '0 0' }, { translate: `${end.left - start.left}px ${end.top - start.top}px` }], { duration: Number.parseFloat(style.getPropertyValue('--ui-duration-slow')) || 300, easing: style.getPropertyValue('--ui-ease').trim() || 'ease' })
  way.finished.finally(() => box.remove()).catch(() => undefined)
}
