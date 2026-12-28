// What a change of page needs that the browser does by itself for a document: the title, the focus
// on the new page (else it stays on a link that is gone, and nobody hears that something happened),
// the place on the page.
import { nextTick } from 'vue'
import type { RouteLocationNormalized, Router, RouterScrollBehavior } from 'vue-router'

const site = 'govengers/ui'

export function titleFor(route: RouteLocationNormalized): string {
  const { title } = route.meta
  const own = typeof title === 'function' ? title(route) : title
  return own ? `${own} - ${site}` : `${site}: Vue components you copy into your project`
}

export const scroll: RouterScrollBehavior = (to, from, saved) => {
  if (saved) return saved
  if (to.hash) return { el: to.hash }
  // The same page with another tab, filter or application stays where it is.
  return to.path === from.path ? false : { top: 0 }
}

export function followRoute(router: Router): void {
  router.afterEach(async (to, from, failure) => {
    if (failure) return
    document.title = titleFor(to)
    if (from.matched.length === 0 || to.path === from.path || to.hash) return
    await nextTick()
    const heading = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('main')
    if (!heading) return
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  })
}
