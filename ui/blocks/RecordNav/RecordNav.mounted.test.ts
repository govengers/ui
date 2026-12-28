// RecordNav mounted: through the records in the order of the list, past the page that was on screen, and what
// it does when nobody came from a list.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle } from '../../../scripts/test/mount'
import { live } from '../../../demo/src/fake/api'
import { forgetWays, keepWay, wayOf } from '../../way'
import RecordNav from './RecordNav.vue'

afterEach(() => forgetWays())

/** The names are the order of the list; `from` and `size` say which page of it was on screen. */
async function nav(at: number, from: number, size: number, target: unknown = live.customers) {
  let router!: Router
  let ids: string[] = []
  const { root, engine } = mount(defineComponent(() => {
    router = useRouter()
    return () => {
      const id = String(router.currentRoute.value.params['any']).split(',')[1]
      return id ? h(RecordNav as Component, { of: 'customers', id, target, to: (record: string) => `/customers/${record}` }) : null
    }
  }))
  ids = [...engine.store.tables.customers].sort((one, other) => new Intl.Collator().compare(one.name, other.name)).map(({ id }) => id)
  if (size > 0) keepWay('customers', { address: '/customers', ids: ids.slice(from, from + size), before: from, total: ids.length, size, query: { sort: ['name'] } })
  await router.push(`/customers/${ids[at]}`)
  await settle(8)
  const step = async (name: string) => {
    root.querySelector<HTMLElement>(`[aria-label="${name}"]`)!.click()
    await settle(8)
  }
  return { root, router, ids, step, place: () => root.querySelector('.ui-record-nav__place')?.textContent, here: () => router.currentRoute.value.path.split('/').at(-1) }
}

test('next and previous go through the list as it was left, also by J and K', async () => {
  const { place, step, here, ids, root } = await nav(3, 0, 10)
  expect(place()).toBe('4 of 90')
  await step('Next')
  expect([here(), place()]).toEqual([ids[4], '5 of 90'])
  key(document.body, 'k')
  await settle(8)
  expect(here()).toBe(ids[3]!)
  expect(root.querySelector('nav')!.getAttribute('aria-label')).toBe('Records of the list')
})

test('past the page that was on screen it reads on, in both directions', async () => {
  const { place, step, here, ids } = await nav(19, 10, 10)
  expect(wayOf('customers')!.ids).toEqual(ids.slice(10, 30))
  await step('Next')
  expect([here(), place()]).toEqual([ids[20], '21 of 90'])
  const back = await nav(10, 10, 10)
  expect(wayOf('customers')!.ids.slice(0, 11)).toEqual(ids.slice(0, 11))
  await back.step('Previous')
  expect([back.here(), back.place()]).toEqual([ids[9], '10 of 90'])
})

test('at the end of the list the button is off, keeps the focus and leads nowhere', async () => {
  const { root, step, here, ids, place } = await nav(88, 80, 10)
  root.querySelector<HTMLElement>('[aria-label="Next"]')!.focus()
  await step('Next')
  expect(place()).toBe('90 of 90')
  expect(root.querySelector('[aria-label="Next"]')!.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Next')
  await step('Next')
  expect(here()).toBe(ids[89]!)
})

test('nobody came from a list, or the record is not in it: nothing is there', async () => {
  expect((await nav(3, 0, 0)).root.querySelector('nav')).toBeNull()
  expect((await nav(50, 0, 10)).root.querySelector('nav')).toBeNull()
})
