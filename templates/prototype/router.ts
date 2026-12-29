// The pages of the application. Every route says what it is (`meta`): scripts/app-map.ts makes the
// agent's map from it. Pages are lazy imports, so this file loads without a browser.
import { createRouter, createWebHistory, type RouteRecordRaw, type Router } from 'vue-router'
import { feedback } from './feedback'
import { loadAnew } from './ui/outdated'

declare module 'vue-router' {
  interface RouteMeta {
    page?: string
    title?: string
    intent?: string
  }
}

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('./pages/Home/Home.vue'), meta: { page: 'home', title: 'Home', intent: 'Start here' } },
  // Until there is a sign-in it is open to whoever has the prototype; with one it is for administrators alone.
  ...(feedback.users ? [{ path: '/feedback', name: 'feedback.list', component: () => import('./pages/Feedback/Feedback.vue'), meta: { page: 'feedback.list', title: 'Feedback', intent: 'Read what users sent and decide what becomes of it' } }] : []),
]

/** The rows of a list come after the page: until it is as long as it was it cannot be scrolled there. Waits a second at the most, and gives up when somebody scrolls or goes on. */
function whenItIsThere<Place extends { top: number }>(place: Place, here: () => boolean): Promise<Place | false> {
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

export function createAppRouter(): Router {
  const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes,
    // Back returns to the place, a filter or a tab in the address stays where it is, a new page starts at its top.
    scrollBehavior: (to, from, saved) => (saved ? whenItIsThere(saved, () => router.currentRoute.value === to) : to.path === from.path ? false : { top: 0 }),
  })
  loadAnew(router)
  // vue-router notes the place as the page goes (pagehide), which Chrome and Firefox drop on a reload: it is noted before that, too.
  window.addEventListener('beforeunload', () => {
    if (history.state) history.replaceState({ ...history.state, scroll: { left: window.scrollX, top: window.scrollY } }, '')
  })
  router.afterEach((to) => { document.title = to.meta.title === undefined ? '%NAME%' : `${to.meta.title} - %NAME%` })
  return router
}
