// outdated: a tab that was open while a new version was released. The files of the old one are gone, so a page it has not
// loaded yet does not come: the router gives up in silence, and the link seems dead. The new version is loaded instead.
import { START_LOCATION, type RouteLocationNormalized, type Router } from 'vue-router'

/** Once, where the router is made. `go` is for an application whose address does not say all, or that loads a page itself. */
export function loadAnew(router: Router, go = (to: RouteLocationNormalized): void => location.assign(router.resolve(to.fullPath).href)): void {
  let lost: unknown
  // Vite tells of every file that did not come, with the error that the router gets, too.
  window.addEventListener('vite:preloadError', (event) => { lost = event.payload })
  router.onError(async (error: unknown, to, from) => {
    // A page that has just been loaded has the new files: loading it again would never end.
    if (error !== lost || from === START_LOCATION) return console.error(error)
    // Without a connection nothing is gone, and the browser would put a page of its own over the application.
    const answers = await fetch(location.href, { method: 'HEAD', cache: 'no-store' }).then(() => true, () => false)
    // Meanwhile they may have gone somewhere else.
    if (answers && router.currentRoute.value === from) go(to)
  })
}
