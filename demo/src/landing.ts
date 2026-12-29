// Where a page of the site or of a sample application stands after Back and after a reload.

/**
 * The way back leads to the place somebody left. The rows of a list come after the page: until it is as long
 * as it was it cannot be scrolled there, so this waits for them, a second at the most, and gives up when
 * somebody scrolls or goes on.
 */
export function whenItIsThere<Place extends { top: number }>(place: Place, here: () => boolean): Promise<Place | false> {
  const from = window.scrollY
  const until = performance.now() + 1000
  return new Promise((resolve) => {
    const look = (): void => {
      if (!here() || window.scrollY !== from) resolve(false)
      else if (document.documentElement.scrollHeight >= place.top + window.innerHeight || performance.now() >= until) resolve(place)
      else setTimeout(look, 16)
    }
    look()
  })
}

/** vue-router notes the place as the page goes (pagehide), which Chrome and Firefox drop on a reload: it is noted before that, too. */
export function keepPlaceOnReload(): void {
  window.addEventListener('beforeunload', () => {
    if (history.state) history.replaceState({ ...history.state, scroll: { left: window.scrollX, top: window.scrollY } }, '')
  })
}
