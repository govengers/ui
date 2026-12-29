import { afterEach, expect, spyOn, test } from 'bun:test'
import '../scripts/test/setup'
import { createMemoryHistory, createRouter, type RouteLocationNormalized } from 'vue-router'
import { loadAnew } from './outdated'

const real = globalThis.fetch
const said = spyOn(console, 'error')
afterEach(() => { globalThis.fetch = real; said.mockReset() })

/** What Vite's loader does for a file that is not there. */
function lose(): Promise<never> {
  const failure = new TypeError('no such file')
  window.dispatchEvent(Object.assign(new Event('vite:preloadError'), { payload: failure }))
  return Promise.reject(failure)
}
function tab(server: 'answers' | 'silent' = 'answers') {
  said.mockImplementation(() => undefined)
  let asked = Promise.resolve()
  const answer = async () => {
    await new Promise((done) => setTimeout(done, 5))
    if (server === 'silent') throw new TypeError('offline')
    return new Response()
  }
  globalThis.fetch = (() => { const each = answer(); asked = each.then(() => undefined, () => undefined); return each }) as unknown as typeof fetch
  const page = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory('/shop/'),
    routes: [
      { path: '/', component: page }, { path: '/open', component: page }, { path: '/orders/:id', component: lose },
      { path: '/broken', component: page, beforeEnter: () => { throw new Error('a guard') } },
    ],
  })
  const went: string[] = []
  loadAnew(router, (to: RouteLocationNormalized) => went.push(router.resolve(to.fullPath).href))
  /** Until the server has answered and what follows from it is done. */
  const settled = async () => { await asked; await new Promise((done) => setTimeout(done)) }
  return { router, went, settled, press: async (to: string) => { await router.push(to).catch(() => undefined); await settled() } }
}

test('a link to a page whose file is gone loads that page with the files there are now', async () => {
  const { router, went, press } = tab()
  await router.push('/')
  await press('/orders/7?tab=lines')
  expect(went).toEqual(['/shop/orders/7?tab=lines'])
})

test('not without a connection, not on the page that was just loaded, not for another failure, not after they went elsewhere', async () => {
  const offline = tab('silent')
  await offline.router.push('/')
  await offline.press('/orders/7')
  expect(offline.went).toEqual([])

  const fresh = tab()
  await fresh.press('/orders/7')
  expect(fresh.went).toEqual([])
  expect(said).toHaveBeenCalledTimes(1) // the router keeps silent once somebody listens

  const broken = tab()
  await broken.router.push('/')
  await broken.press('/broken')
  expect(broken.went).toEqual([])

  const quick = tab()
  await quick.router.push('/')
  await quick.router.push('/orders/7').catch(() => undefined)
  await quick.router.push('/open')
  await quick.settled()
  expect(quick.went).toEqual([])
})
