/**
 * Whether an example needs a width from outside. What asks its container for its width has none to
 * offer, and a grid that fits in as many columns as it can stands there with one: with more room it gets
 * much lower. What is as wide as its words stays as it is.
 */
export function wantsRoom(box: HTMLElement, width: string): boolean {
  if ([...box.querySelectorAll('*')].some(element => getComputedStyle(element).containerType === 'inline-size')) return true
  const narrow = box.offsetHeight
  const { style } = box
  const before = style.width
  style.width = width
  const broad = box.offsetHeight
  style.width = before
  return broad < narrow * 0.75
}
