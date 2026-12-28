// DetailDrawer mounted: beside the list where both have room and over it where they have not, the keys in
// both, where the focus goes when the record is closed, and the open record in the address. jsdom lays
// nothing out, so the width comes from here.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, reactive, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle } from '../../../scripts/test/mount'
import { TestResizeObserver } from '../../../scripts/test/resize'
import DetailDrawer from './DetailDrawer.vue'

const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
let width = 1100
beforeEach(() => {
  width = 1100
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
})
afterEach(() => { Object.defineProperty(Element.prototype, 'clientWidth', own) })

async function drawer(props: Record<string, unknown> = {}, open: string | null = null) {
  const now = reactive({ open, closed: 0, beside: undefined as boolean | undefined })
  let router!: Router
  const { root } = mount(defineComponent(() => {
    router = useRouter()
    return () => h(DetailDrawer as Component, {
      'ids': ['a', 'b', 'c'], 'title': `Record ${now.open ?? ''}`, 'item': { name: now.open }, ...props,
      'modelValue': now.open, 'onUpdate:modelValue': (id: string | null) => { now.open = id }, 'onClose': () => { now.closed++ },
    }, {
      list: ({ beside }: { beside: boolean }) => {
        now.beside = beside
        return [h('input', { id: 'search' }), h('button', { id: 'row' }, 'Row')]
      },
      default: ({ item }: { item: { name: string } }) => h('button', { id: 'copy' }, `Copy ${item.name}`),
    })
  }))
  await settle()
  const at = <Kind extends HTMLElement = HTMLElement>(selector: string): Kind => root.querySelector<Kind>(selector)!
  return { root, now, router, at, record: () => root.querySelector<HTMLElement>('aside'), sheet: () => root.querySelector<HTMLDialogElement>('dialog') }
}

test('with room it stands beside the list, takes no focus and has a name; without, it is a dialog over it', async () => {
  const { now, at, record, sheet } = await drawer()
  expect([now.beside, record(), sheet()]).toEqual([true, null, null])
  at('#row').focus()
  now.open = 'b'
  await settle()
  expect(document.activeElement?.id).toBe('row')
  expect(document.getElementById(record()!.getAttribute('aria-labelledby')!)?.textContent).toBe('Record b')
  width = 700
  TestResizeObserver.last!.report()
  await settle()
  await Bun.sleep(40) // it fades
  expect(now.beside).toBe(false)
  expect(record()).toBeNull()
  expect(sheet()!.open).toBe(true)
})

test('beside the list the arrows step from inside the record only, and Escape closes from the list too', async () => {
  const { now, at } = await drawer({}, 'a')
  key(at('#row'), 'ArrowRight')
  expect(now.open).toBe('a')
  key(at('#copy'), 'ArrowRight')
  await settle()
  expect(now.open).toBe('b')
  key(at('#search'), 'Escape')
  expect(now.open).toBe('b')
  at('#row').focus()
  expect(key(at('#row'), 'Escape').defaultPrevented).toBe(true)
  await settle()
  expect([now.open, now.closed]).toEqual([null, 1])
  expect(document.activeElement?.id).toBe('row')
})

test('closed from inside, the focus goes back to where it was in the list', async () => {
  const { now, at, record } = await drawer({}, 'a')
  at('#row').focus()
  record()!.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.focus()
  record()!.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click()
  await settle()
  expect(now.open).toBeNull()
  expect(document.activeElement?.id).toBe('row')
})

test('the open record stands in the address, and the address opens and closes it', async () => {
  const { now, router } = await drawer({ syncQuery: true })
  now.open = 'c'
  await settle(8)
  expect(router.currentRoute.value.query['item']).toBe('c')
  await router.push('/list?item=b')
  await settle(8)
  expect(now.open).toBe('b')
  await router.push('/list')
  await settle(8)
  expect(now.open).toBeNull()
})

test('the title leads to the page of the record', async () => {
  const { at } = await drawer({ to: '/customers/a' }, 'a')
  expect(at<HTMLAnchorElement>('h2 a').getAttribute('href')).toBe('/customers/a')
})
