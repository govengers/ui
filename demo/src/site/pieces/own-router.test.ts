// A link of a demo leads to a page of the application it was cut from: it is named, not opened.
import { expect, test } from 'bun:test'
import { createApp } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { demoRouter, historyAt, stayAt } from './own-router'

test('a demo with the address of the window keeps its path, takes what a link does to its query, and says where the others lead', async () => {
  const router = demoRouter(createMemoryHistory())
  const led = stayAt(router, '/ui/BarList')
  await router.push('/ui/BarList?bare=1')
  await router.push({ query: { tab: 'open' } })
  expect([router.currentRoute.value.fullPath, led.value]).toEqual(['/ui/BarList?tab=open', undefined])
  await router.push({ path: '/customers', query: { country: 'at' } })
  expect([router.currentRoute.value.fullPath, led.value]).toEqual(['/ui/BarList?tab=open', '/customers?country=at'])
  await router.push({ query: { tab: 'paid' } })
  expect([router.currentRoute.value.fullPath, led.value]).toEqual(['/ui/BarList?tab=paid', undefined])
})

test('an example begins at the address of its piece: nobody has pressed a link yet', async () => {
  const router = demoRouter(historyAt('/ui/BarList'))
  createApp({ render: () => null }).use(router)
  await router.isReady()
  expect(router.currentRoute.value.fullPath).toBe('/ui/BarList')
})
