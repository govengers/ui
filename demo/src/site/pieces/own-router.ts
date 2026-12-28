// A demo inside a page of the site gets a router of its own: its links and filters change an address
// that nobody sees, not the one of the site. It knows no routes by name, as those belong to the
// application a demo was cut from, so any link resolves and leads nowhere.
import { provide, shallowReactive } from 'vue'
import { createMemoryHistory, createRouter, routeLocationKey, routerKey, routerViewLocationKey, START_LOCATION, type RouteLocationNormalizedLoaded, type RouteLocationRaw, type Router, type RouterHistory } from 'vue-router'

export function demoRouter(history: RouterHistory = createMemoryHistory()): Router {
  const router = createRouter({ history, routes: [{ path: '/:rest(.*)*', component: { render: () => null } }] })
  const { resolve, push, replace } = router
  router.resolve = (to: RouteLocationRaw) => { try { return resolve(to) } catch { return resolve('/') } }
  router.push = to => push(router.resolve(to).fullPath)
  router.replace = to => replace(router.resolve(to).fullPath)
  return router
}

export function provideOwnRouter(path: string): void {
  const router = demoRouter()
  void router.replace(path)
  // As `app.use(router)` does it.
  const route = {} as RouteLocationNormalizedLoaded
  for (const key of Object.keys(START_LOCATION) as (keyof RouteLocationNormalizedLoaded)[]) Object.defineProperty(route, key, { get: () => router.currentRoute.value[key], enumerable: true })
  provide(routerKey, router)
  provide(routeLocationKey, shallowReactive(route))
  provide(routerViewLocationKey, router.currentRoute)
}
