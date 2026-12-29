import { afterEach, expect, test } from 'bun:test'
import { computed } from 'vue'
import { backTo, forgetWays, joined, keepWay, wayOf, type Way } from './way'

const way = (patch: Partial<Way> = {}): Way => ({ address: '/customers?search=caf&page=2&item=c', ids: ['c', 'd'], before: 2, total: 9, size: 2, query: { sort: ['name'] }, ...patch })
afterEach(() => { forgetWays(); sessionStorage.clear() })

test('a way lasts through a reload, and only as long as somebody is signed in', () => {
  keepWay('customers', way())
  expect(JSON.parse(sessionStorage.getItem('ui.way.customers')!)).toEqual(way())
  expect(wayOf('customers')).toEqual(way())
  forgetWays()
  expect(wayOf('customers')).toBeUndefined()
  sessionStorage.setItem('ui.way.customers', 'no JSON')
  expect(wayOf('customers')).toBeUndefined()
})

test('a sign-out after a reload forgets what only the storage still knows', () => {
  sessionStorage.setItem('ui.way.orders', JSON.stringify(way({ address: '/orders?search=ada' })))
  sessionStorage.setItem('draft', 'not a way')
  forgetWays()
  expect(wayOf('orders')).toBeUndefined()
  expect(sessionStorage.getItem('draft')).toBe('not a way')
})

test('a link that leads back after a reload is gone with the sign-out, too', () => {
  sessionStorage.setItem('ui.way.orders', JSON.stringify(way({ address: '/orders?search=ada' })))
  const back = computed(() => backTo('orders', '/orders'))
  expect(back.value).toBe('/orders?search=ada')
  forgetWays()
  expect(back.value).toBe('/orders')
})

test('rows read past an end join on their side, without those that are known', () => {
  // d and e have moved up since: they come again, or as the first ones.
  expect(joined(way(), 'after', ['b', 'c', 'd', 'e', 'f']).ids).toEqual(['c', 'd', 'e', 'f'])
  expect(joined(way(), 'after', ['e', 'f']).ids).toEqual(['c', 'd', 'e', 'f'])
  expect(joined(way(), 'before', ['a', 'b', 'c', 'd'])).toMatchObject({ ids: ['a', 'b', 'c', 'd'], before: 0 })
})

test('where nothing more comes the way ends, and nobody asks again', () => {
  expect(joined(way(), 'after', ['c', 'd'])).toMatchObject({ ids: ['c', 'd'], total: 4 })
  expect(joined(way(), 'before', ['c', 'd'])).toMatchObject({ ids: ['c', 'd'], before: 0 })
})

test('back to the list as it was left, on the page of the record', () => {
  expect(backTo('customers', '/customers')).toBe('/customers')
  keepWay('customers', joined(way(), 'after', ['e', 'f', 'g']))
  expect(backTo('customers', '/customers')).toBe('/customers?search=caf&page=2&item=c')
  expect(backTo('customers', '/customers', 'g')).toBe('/customers?search=caf&page=4&item=g')
  keepWay('customers', way({ address: '/customers?page=2', before: 0 }))
  expect(backTo('customers', '/customers', 'd')).toBe('/customers')
  // Opened from elsewhere: the list as it was.
  expect(backTo('customers', '/customers', 'z')).toBe('/customers?page=2')
  // One list without pages: its preview is that of the record that is open now.
  keepWay('customers', way({ address: '/customers?item=c', size: 0, before: 0 }))
  expect([backTo('customers', '/customers', 'd'), backTo('customers', '/customers', 'z')]).toEqual(['/customers?item=d', '/customers?item=c'])
  // A question in the search, and the place on the page.
  keepWay('customers', way({ address: '/customers?search=who?&page=2#north' }))
  expect(backTo('customers', '/customers', 'c')).toBe('/customers?search=who?&page=2#north')
  // A key without a value stays one.
  keepWay('customers', { ...wayOf('customers')!, address: '/customers?archived&q=a+b' })
  expect([backTo('customers', '/customers'), backTo('customers', '/customers', 'c')]).toEqual(['/customers?archived&q=a+b', '/customers?archived&q=a+b&page=2'])
})
