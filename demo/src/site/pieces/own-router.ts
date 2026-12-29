// A demo inside a page of the site gets a router of its own: its links and filters change an address
// that nobody sees, not the one of the site. It knows no routes by name, as those belong to the
// application a demo was cut from, so any link resolves and leads nowhere.
import { computed, nextTick, provide, ref, shallowReactive, type ComputedRef, type Ref } from 'vue'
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

/** A history that begins at the address, as that of a document does: an application that gets a router goes where the history stands, whatever the router was told before. */
export function historyAt(path: string): RouterHistory {
  const history = createMemoryHistory()
  history.replace(path)
  return history
}

/** For a demo whose address is that of the window: what leads away from its `path` is not followed, for a reload would find no page there. Answers with where the last link led to. */
export function stayAt(router: Router, path: string): Ref<string | undefined> {
  const led = ref<string>()
  router.beforeEach((to, from) => {
    const here = from === START_LOCATION || to.path.replace(/\/$/, '') === path
    led.value = here ? undefined : to.fullPath
    return here
  })
  return led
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
