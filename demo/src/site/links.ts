// Words that were made into HTML while the site was built bring their links along as plain anchors with
// the address inside the site in `data-to`. Pressed they go through the router, like every other link:
// one listener for all pages, and the browser still does what it does with a link and a key held down.
import type { Router } from 'vue-router'

export function followLinks(router: Pick<Router, 'push'>, page: Document = document): void {
  page.addEventListener('click', (event) => {
    const to = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[data-to]')?.dataset['to'] : undefined
    if (!to || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    void router.push(to)
  })
}
