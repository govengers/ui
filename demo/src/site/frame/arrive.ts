// What a change of page needs that the browser does by itself for a document: the title, the focus
// on the new page (else it stays on a link that is gone, and nobody hears that something happened),
// the place on the page.
import { nextTick } from 'vue'
import type { RouteLocationNormalized, Router, RouterScrollBehavior } from 'vue-router'

const site = 'govengers/ui'

declare module 'vue-router' {
  interface RouteMeta {
    /** The words of the page where they are loaded by themselves: they are there before the title changes, or the new title would stand over the old text. */
    content?: (route: RouteLocationNormalized) => Promise<unknown> | undefined
  }
}

export function titleFor(route: RouteLocationNormalized): string {
  const { title } = route.meta
  const own = typeof title === 'function' ? title(route) : title
  return own ? `${own} - ${site}` : `${site}: Vue components you copy into your project`
}

/** What a hash names, if it is there. */
export const partOf = (hash: string): HTMLElement | null => document.getElementById(decodeURIComponent(hash.slice(1)))

/**
 * To a part of the page. The router reckons without the room the page keeps free under its bar; the
 * browser knows it. The focus goes along, or the next Tab goes on from the link and leads back up.
 */
export function arriveAt(hash: string, first = false): void {
  const part = partOf(hash)
  // What a link in an example shows stands beside that link: the page moves only for somebody who comes for it, and shows it with what is around it.
  const inside = part?.closest('.thing')
  if (!part || (inside && !first)) return
  part.scrollIntoView(inside ? { block: 'center' } : undefined)
  const heading = part.matches('summary, h1, h2, h3') ? part : part.querySelector<HTMLElement>('summary, h2, h3') ?? part
  if (heading.tabIndex < 0) heading.tabIndex = -1
  // Whoever has only just opened the address pressed nothing yet: to the browser that is a keyboard, and it would ring the heading.
  if (!navigator.userActivation?.hasBeenActive) {
    heading.style.outline = 'none'
    heading.addEventListener('blur', () => heading.style.removeProperty('outline'), { once: true })
  }
  heading.focus({ preventScroll: true })
}

export const scroll: RouterScrollBehavior = (to, from, saved) => {
  if (saved) return saved
  if (to.hash) {
    // A new query beside the same part, a prop that was set, is no way there.
    if (to === from || to.hash !== from.hash || to.path !== from.path) arriveAt(to.hash)
    return false
  }
  // The same page with another tab, filter or application stays where it is.
  return to.path === from.path ? false : { top: 0 }
}

export function followRoute(router: Router): void {
  // Not the first page, which has nothing to stay on. What cannot be loaded says so itself (NotLoaded.vue).
  router.beforeResolve(async (to, from) => { if (from.matched.length > 0) await to.meta.content?.(to)?.catch(() => undefined) })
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
