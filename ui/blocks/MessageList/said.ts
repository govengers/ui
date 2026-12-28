// What a screen reader hears of a conversation (D109): one polite region says each message that
// comes in, once and whole. The log itself is silent: with it live, an answer that streams would be
// read push by push, and a page of older messages from top to bottom.

/** More than this many at once are counted, not read. */
export const mostSaid = 3

/** What a row shows, as words: the source would be read with its markdown. A slot that draws more than words marks those that are read. */
export function spokenText(row: Element | null): string {
  return [...(row?.querySelectorAll('[data-spoken]') ?? [])].filter((part) => !part.querySelector('[data-spoken]')).map((part) => {
    const copy = part.cloneNode(true) as Element
    // The number of a source is for the eye.
    for (const mark of copy.querySelectorAll('[data-unspoken]')) mark.remove()
    // textContent knows neither: the words around a line break would run into one, a picture would be silent.
    for (const gap of copy.querySelectorAll('br, img')) gap.replaceWith(` ${gap.getAttribute('alt') ?? ''} `)
    return copy.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  }).filter(Boolean).join(' ')
}
