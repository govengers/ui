// The pages of the application. Every route says what it is (`meta`): scripts/app-map.ts makes the
// agent's map from it. Pages are lazy imports, so this file loads without a browser.
import { createRouter, createWebHistory, type RouteRecordRaw, type Router } from 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    page?: string
    title?: string
    intent?: string
  }
}

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('./pages/Home/Home.vue'), meta: { page: 'home', title: 'Home', intent: 'Start here' } },
]

export function createAppRouter(): Router {
  const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes,
    // Back returns to the place, a filter or a tab in the address stays where it is, a new page starts at its top.
    scrollBehavior: (to, from, saved) => saved ?? (to.path === from.path ? false : { top: 0 }),
  })
  router.afterEach((to) => { document.title = to.meta.title === undefined ? '%NAME%' : `${to.meta.title} - %NAME%` })
  return router
}
