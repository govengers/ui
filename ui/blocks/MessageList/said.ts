// What a screen reader hears of a conversation (D109): one polite region says each message that
// comes in, once and whole. The log itself is silent: with it live, an answer that streams would be
// read push by push, and a page of older messages from top to bottom.

/** More than this many at once are counted, not read. */
export const mostSaid = 3

/** A table with more rows than this is named, not read cell by cell: whoever wants it walks to it. */
const mostRows = 3
/** What ends a line or a cell for the eye, and would run into the next word for the ear. */
const ends = 'br, p, li, h1, h2, h3, h4, h5, h6, pre, blockquote, dt, dd, tr'

/**
 * What a row shows, as words: the source would be read with its markdown. A slot that draws more than words marks those that are read.
 * `table` names a table of so many rows.
 */
export function spokenText(row: Element | null, table?: (rows: number) => string): string {
  return [...(row?.querySelectorAll('[data-spoken]') ?? [])].filter((part) => !part.querySelector('[data-spoken]')).map((part) => {
    const copy = part.cloneNode(true) as Element
    // The number of a source is for the eye.
    for (const mark of copy.querySelectorAll('[data-unspoken]')) mark.remove()
    for (const grid of copy.querySelectorAll('table')) {
      const rows = [...grid.rows].filter((line) => line.querySelector('td')).length
      if (table && rows > mostRows) grid.replaceWith(` ${table(rows)} `)
    }
    // textContent knows none of these: the words around a line break and two cells would run into one, a picture would be silent.
    for (const picture of copy.querySelectorAll('img')) picture.replaceWith(` ${picture.getAttribute('alt') ?? ''} `)
    for (const cell of copy.querySelectorAll('td + td, th + th, th + td')) cell.before(', ')
    for (const end of copy.querySelectorAll(ends)) end.after(' ')
    return copy.textContent?.replace(/\s+/g, ' ').replace(/ ,/g, ',').trim() ?? ''
  }).filter(Boolean).join(' ')
}
