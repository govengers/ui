// Where a reader left a conversation, by its key, for as long as the page stands: a panel that was closed for
// the record a message led to, another conversation in between.

interface Place {
  /** The newest message then: once there is another one, it is read from the end again. */
  last: string
  /** The message at the upper edge, and how far below the edge it stood, in px: a field under the list that grows after it was opened moves nobody. */
  id: string
  below: number
}
const places = new Map<string, Place>()

/** Somebody at the end comes back to the end: nothing is kept. */
export function leavePlace(key: string | undefined, box: HTMLElement | null, last: string | undefined, atEnd: boolean): void {
  if (key === undefined || !box || last === undefined) return
  const { top, height } = box.getBoundingClientRect()
  const first = atEnd ? undefined : [...box.querySelectorAll<HTMLElement>('[data-message]')].find((one) => one.getBoundingClientRect().bottom > top)
  if (first && height > 0) places.set(key, { last, id: first.dataset['message']!, below: first.getBoundingClientRect().top - top })
  else places.delete(key)
}

export function placeLeft(key: string | undefined, last: string | undefined): Pick<Place, 'id' | 'below'> | undefined {
  const place = key === undefined ? undefined : places.get(key)
  return place?.last === last ? place : undefined
}
