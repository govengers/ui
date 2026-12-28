// A demo inside a page of the site gets a router of its own: its links and filters change an address
// that nobody sees, not the one of the site. It knows no routes by name, as those belong to the
// application a demo was cut from, so any link resolves and leads nowhere.
import { computed, nextTick, provide, shallowReactive, type ComputedRef } from 'vue'
import { createMemoryHistory, createRouter, routeLocationKey, routerKey, routerViewLocationKey, START_LOCATION, type RouteLocationNormalizedLoaded, type RouteLocationRaw, type Router, type RouterHistory } from 'vue-router'
import { rememberFocus } from '../../../../ui/focus'

export function demoRouter(history: RouterHistory = createMemoryHistory()): Router {
  const router = createRouter({ history, routes: [{ path: '/:rest(.*)*', component: { render: () => null } }] })
  const { resolve, push, replace } = router
  router.resolve = (to: RouteLocationRaw) => { try { return resolve(to) } catch { return resolve('/') } }
  router.push = to => push(router.resolve(to).fullPath)
  router.replace = to => replace(router.resolve(to).fullPath)
  // An example that opens in place takes its links away with it: the focus goes on to what stands there now. In an
  // application the next page says where it goes.
  router.afterEach(() => void nextTick(rememberFocus()))
  return router
}

/** Answers with the address a link of the demo has led to, undefined while it is where it began. */
export function provideOwnRouter(path: string): ComputedRef<string | undefined> {
  const router = demoRouter()
  void router.replace(path)
  // As `app.use(router)` does it.
  const route = {} as RouteLocationNormalizedLoaded
  for (const key of Object.keys(START_LOCATION) as (keyof RouteLocationNormalizedLoaded)[]) Object.defineProperty(route, key, { get: () => router.currentRoute.value[key], enumerable: true })
  provide(routerKey, router)
  provide(routeLocationKey, shallowReactive(route))
  provide(routerViewLocationKey, router.currentRoute)
  return computed(() => (router.currentRoute.value.matched.length > 0 && router.currentRoute.value.path !== path ? router.currentRoute.value.fullPath : undefined))
}
