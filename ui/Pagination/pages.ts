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

/**
 * The number somebody typed or pasted: as the language draws it, in its own digits and groups, too, or with any
 * sign between the thousands: 1.284, 1,284, 1 284. NaN for anything else.
 */
export function pageOf(typed: string, locale: string): number {
  const plain = new Intl.NumberFormat(locale, { useGrouping: false })
  const own = Array.from({ length: 10 }, (_, digit) => plain.format(digit))
  const text = typed.trim().replace(/\p{Nd}/gu, (digit) => (own.includes(digit) ? String(own.indexOf(digit)) : digit))
  const page = Number(text.replace(/\D/g, ''))
  const drawn = (): boolean => typed.trim() === new Intl.NumberFormat(locale).format(page)
  return /^\d+$|^\d{1,3}([.,'’\s]\d{3})+$/.test(text) || (text !== '' && drawn()) ? page : NaN
}
