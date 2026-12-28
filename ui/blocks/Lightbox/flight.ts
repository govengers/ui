// The picture that grows out of its tile and goes back into it, by transform and by what is cut off:
// a tile shows the middle of a picture, the Lightbox all of it.

export interface Frame { left: number; top: number; width: number; height: number }

/** What a picture at `large` has to be moved, scaled and cut to, so that it covers `small` as `object-fit: cover` does. */
export function covering(small: Frame, large: Frame): { x: number; y: number; scale: number; cut: { x: number; y: number } } {
  const scale = Math.max(small.width / large.width, small.height / large.height)
  return {
    x: small.left + small.width / 2 - (large.left + large.width / 2),
    y: small.top + small.height / 2 - (large.top + large.height / 2),
    scale,
    cut: { x: Math.max(0, (large.width - small.width / scale) / 2), y: Math.max(0, (large.height - small.height / scale) / 2) },
  }
}

/** The element an item has on the page behind: `data-lightbox="<id>"`. The nearest to `from`, the control it was opened with: two lists of one page may know the same file. */
export function placeOf(id: string, from?: Element | null): HTMLElement | undefined {
  for (let around = from ?? null; around; around = around.parentElement) {
    const near = [around, ...around.querySelectorAll('[data-lightbox]')].find((one) => one instanceof HTMLElement && one.dataset['lightbox'] === id)
    if (near) return near as HTMLElement
  }
  return [...document.querySelectorAll<HTMLElement>('[data-lightbox]')].find(({ dataset }) => dataset['lightbox'] === id)
}

/** What is seen of it there, its picture if it has one; undefined when it is out of sight. */
export function tileOf(id: string, from?: Element | null): { box: DOMRect; image: HTMLImageElement | null; round: number } | undefined {
  const marked = placeOf(id, from)
  if (!marked) return undefined
  const image = marked.matches('img') ? marked as HTMLImageElement : marked.querySelector('img')
  const box = (image ?? marked).getBoundingClientRect()
  if (box.width === 0 || box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) return undefined
  return { box, image, round: parseFloat(getComputedStyle(image ?? marked).borderTopLeftRadius) || 0 }
}

/** Plays it. `from`: where the picture is seen now, when a finger has pulled it out of its place. */
export function fly(picture: HTMLElement, tile: { box: DOMRect; round: number }, way: 'in' | 'out', from?: Frame): void {
  if (!picture.animate) return
  const style = getComputedStyle(picture)
  const read = (name: string): string => style.getPropertyValue(name).trim()
  if (Number(read('--ui-motion')) === 0) return
  const large = picture.getBoundingClientRect()
  if (large.width === 0) return
  const { x, y, scale, cut } = covering(tile.box, large)
  const small: Keyframe = { transform: `translate(${x}px, ${y}px) scale(${scale})`, clipPath: `inset(${cut.y}px ${cut.x}px round ${tile.round / scale}px)` }
  const rest: Keyframe = { transform: from ? `translate(${from.left - large.left}px, ${from.top - large.top}px)` : 'none', clipPath: 'inset(0px 0px round 0px)' }
  const time = read(way === 'in' ? '--ui-duration' : '--ui-duration-fast')
  picture.animate(way === 'in' ? [small, rest] : [rest, small], { duration: parseFloat(time) * (time.endsWith('ms') ? 1 : 1000) || 0, easing: read('--ui-ease-out') || 'ease-out', fill: way === 'out' ? 'forwards' : 'none' })
}
