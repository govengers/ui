// Which pages the pager offers. Always seven places once there are more than seven pages, so that
// Next stays under the pointer while somebody goes through them.

/** A page, or the pages left out before or after the ones around the current one. */
export type Place = number | 'before' | 'after'

/** `pages` is Infinity where nobody knows the last one: then there is no last place. */
export function placesOf(page: number, pages: number): Place[] {
  const run = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index)
  if (pages <= 7) return run(1, pages)
  const last = pages === Infinity ? [] : [pages]
  if (page <= 4) return [...run(1, 5), 'after', ...last]
  if (page >= pages - 3) return [1, 'before', ...run(pages - 4, pages)]
  return [1, 'before', page - 1, page, page + 1, 'after', ...last]
}

/** The number somebody typed or pasted, also as it is drawn: 1.284, 1,284 or 1 284. NaN for anything else. */
export function pageOf(typed: string): number {
  const text = typed.trim()
  return /^\d+$|^\d{1,3}([.,'’\s]\d{3})+$/.test(text) ? Number(text.replace(/\D/g, '')) : NaN
}
