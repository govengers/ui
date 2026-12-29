import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref, watch, type Component, type Ref } from 'vue'
import { RouterView, useRouter, type Router } from 'vue-router'
import { mount, settle, type Mounted } from '../scripts/test/mount'
import { patched, textIn, useAddress, type Address } from './address'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

/** Two pieces on one page, each with a model of its own under its key, as a filter and an order have it. */
async function open(url: string): Promise<{ router: Router; address: Address; models: Record<'status' | 'sort', Ref<string | undefined>>; landed: string[] }> {
  let router!: Router
  let address!: Address
  const models = { status: ref<string>(), sort: ref<string>() }
  const Piece = defineComponent({
    props: { name: { type: String as () => 'status' | 'sort', required: true } },
    setup({ name }) {
      address = useAddress()
      const { query, write } = address
      watch(() => textIn(query.value, name), (value) => (models[name].value = value), { immediate: true })
      watch(models[name], (value) => write({ [name]: value }))
      return () => null
    },
  })
  const ready = ref(false)
  view = mount(defineComponent({
    setup() {
      router = useRouter()
      router.addRoute({ path: '/orders', component: { render: () => null } })
      return () => (ready.value ? [h(Piece as Component, { name: 'status' }), h(Piece as Component, { name: 'sort' }), h(RouterView)] : null)
    },
  }))
  await router.push(url)
  ready.value = true
  await settle(2)
  const landed: string[] = []
  router.afterEach((to, _from, failure) => { if (!failure) landed.push(to.fullPath) })
  return { router, address, models, landed }
}

test('a patch sets and takes out keys, and answers the same query when nothing changes', () => {
  const query = { tab: 'late', page: '2' }
  expect(patched(query, { page: undefined, status: 'open' })).toEqual({ tab: 'late', status: 'open' })
  expect(patched(query, { page: '2', status: undefined })).toBe(query)
  // `?flag` alone is null.
  expect(patched({ flag: null }, { flag: undefined })).toEqual({})
  expect([textIn({ a: ['1', '2'] }, 'a'), textIn({ a: null }, 'a'), textIn({}, 'a')]).toEqual(['1', undefined, undefined])
})

test('what two pieces write in one turn is one navigation, and neither takes back what the other set', async () => {
  const { router, address, models, landed } = await open('/orders?status=open&sort=name&tab=late#rows')
  models.status.value = undefined
  models.sort.value = '-total'
  await nextTick()
  expect(address.query.value).toEqual({ sort: '-total', tab: 'late' })
  await settle()
  expect(landed).toEqual(['/orders?sort=-total&tab=late#rows'])
  expect(router.currentRoute.value.query).toEqual({ sort: '-total', tab: 'late' })
})

test('a tab pressed in the same moment is kept, and so is what is written while a navigation runs', async () => {
  const { router, models } = await open('/orders?status=open')
  void router.push('/orders?status=open&tab=late')
  models.status.value = 'paid'
  await settle()
  expect(router.currentRoute.value.query).toEqual({ status: 'paid', tab: 'late' })
  const slow = router.beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 5)))
  models.status.value = 'draft'
  await settle(1)
  models.sort.value = 'name'
  await new Promise((resolve) => setTimeout(resolve, 20))
  slow()
  expect(router.currentRoute.value.query).toEqual({ status: 'draft', tab: 'late', sort: 'name' })
})

test('the menu, a link and the way back are followed; a refused navigation puts the models back', async () => {
  const { router, models } = await open('/orders?status=open&sort=name')
  await router.push('/orders')
  await settle(2)
  expect([models.status.value, models.sort.value]).toEqual([undefined, undefined])
  router.back()
  await settle(2)
  expect([models.status.value, models.sort.value]).toEqual(['open', 'name'])
  const refuse = router.beforeEach(() => false)
  models.status.value = undefined
  await settle()
  refuse()
  expect([models.status.value, router.currentRoute.value.fullPath]).toEqual(['open', '/orders?status=open&sort=name'])
})

test('on the way to another page nothing is written there, and the piece keeps what it had until it has left', async () => {
  const { router, models } = await open('/orders?status=open')
  models.sort.value = 'name'
  await router.push('/customers?status=active')
  await settle()
  expect([models.status.value, router.currentRoute.value.fullPath]).toEqual(['open', '/customers?status=active'])
})

test('a page that opens in the same turn does not begin with what was written for the last one', async () => {
  const { router, models } = await open('/orders?status=open')
  let begins: unknown
  router.addRoute({ path: '/invoices', component: defineComponent({
    setup() {
      const { query } = useAddress()
      begins = query.value
      return () => null
    },
  }) })
  models.status.value = 'paid'
  await nextTick()
  await router.push('/invoices?tab=late')
  await nextTick()
  expect(begins).toEqual({ tab: 'late' })
  await settle()
  expect(router.currentRoute.value.fullPath).toBe('/invoices?tab=late')
})

test('moved counts what somebody else did to the address, and a write that was refused; not the own ones', async () => {
  const { router, address, models } = await open('/orders?status=open')
  expect(address.moved.value).toBe(0)
  models.sort.value = 'name'
  await settle()
  expect(address.moved.value).toBe(0)
  await router.push('/orders?status=paid')
  expect(address.moved.value).toBe(1)
  // A tab in the same moment as a write of a piece: the navigation is the tab's.
  models.sort.value = '-total'
  void router.push('/orders?status=paid&tab=late')
  await settle()
  expect([address.moved.value, router.currentRoute.value.fullPath]).toEqual([2, '/orders?status=paid&tab=late&sort=-total'])
  const stop = router.beforeEach(() => false)
  models.sort.value = 'name'
  await settle()
  stop()
  expect([address.moved.value, models.sort.value]).toEqual([3, '-total'])
  // One that breaks lets nobody through either.
  const end = router.beforeEach(() => { throw new Error('the rights could not be read') })
  models.sort.value = 'name'
  await settle()
  end()
  expect([address.moved.value, models.sort.value]).toEqual([4, '-total'])
})
