// Which pages the pager offers. Always seven places once there are more than seven pages, so that
// Next stays under the pointer while somebody goes through them.

/** A page, or the pages left out before or after the ones around the current one. */
export type Place = number | 'before' | 'after'

export function placesOf(page: number, pages: number): Place[] {
  const run = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index)
  if (pages <= 7) return run(1, pages)
  if (page <= 4) return [...run(1, 5), 'after', pages]
  if (page >= pages - 3) return [1, 'before', ...run(pages - 4, pages)]
  return [1, 'before', page - 1, page, page + 1, 'after', pages]
}
