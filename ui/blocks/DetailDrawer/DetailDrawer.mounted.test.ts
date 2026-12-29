// The drawer with its list (D69): which record it shows, how it goes from one to the next over the pages of the list,
// what stands there when one is gone, beside the list where both have room and over it where they have not, the address
// both ways, and where the focus is afterwards. jsdom lays nothing out, so the width comes from here.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, inject, nextTick, ref, useTemplateRef, type Component, type Ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { calls, live, type Customer } from '../../../demo/src/fake/api'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { TestResizeObserver } from '../../../scripts/test/resize'
import DescriptionList from '../../DescriptionList/DescriptionList.vue'
import { roomTaken } from '../../fit'
import type { TableKey } from '../../Table/Table.vue'
import type { Walk } from '../SearchTable/useWalk'
import SearchTable from '../SearchTable/SearchTable.vue'
import DetailDrawer from './DetailDrawer.vue'
import { walkOf } from './walk'

let page: Mounted | undefined
let router: Router
let open: Ref<TableKey | null>
let search: Ref<string>
let list: Readonly<Ref<{ walk: Walk<Customer> } | null>>
const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
let width = 1100
beforeEach(() => {
  width = 1100
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
})
afterEach(() => {
  page?.unmount()
  Object.defineProperty(Element.prototype, 'clientWidth', own)
})

/** Three to a page: customers by name, or orders by number, which are read with a cursor. */
async function show(options: { save?: (key: string, value: string) => Promise<unknown>; row?: boolean; foot?: boolean; sync?: boolean; mode?: 'offset' | 'cursor'; rowTo?: (row: Customer) => string } = {}): Promise<Mounted> {
  const [target, one, key] = options.mode === 'cursor' ? [live.orders, live['orders.item'], 'number'] : [live.customers, live['customers.item'], 'name']
  open = ref(null)
  search = ref('')
  const View = defineComponent({
    setup() {
      router = useRouter()
      list = useTemplateRef<{ walk: Walk<Customer> }>('list')
      return () => h(DetailDrawer as Component, {
        'modelValue': open.value, 'onUpdate:modelValue': (id: TableKey | null) => { open.value = id }, 'target': one, 'walk': list.value?.walk,
        'item': options.row === false ? undefined : list.value?.walk.row, 'title': (item: Record<string, unknown>) => item[key], 'syncQuery': options.sync,
      }, {
        list: () => h(SearchTable as Component, { 'ref': 'list', target, 'columns': [{ key, label: 'Name' }], 'rowKey': 'id', 'pageSize': 3, 'mode': options.mode, 'rowTo': options.rowTo, 'defaultSort': { key, direction: 'asc' }, 'search': search.value, 'open': open.value, 'onUpdate:open': (id: TableKey | null) => { open.value = id } }),
        default: ({ item }: { item: Customer }) => options.save ? h(DescriptionList, { record: item.id, save: options.save, items: [{ key: 'email', label: 'Mail', value: item.email, edit: true }] }) : h('p', { class: 'mail' }, item.email),
          ...(options.foot && { actions: () => h('button', { class: 'hold' }, 'Put on hold') }),
      })
    },
  })
  page = mount(View)
  await settle()
  return page
}
const rows = (): HTMLElement[] => [...page!.root.querySelectorAll<HTMLElement>('.ui-table__row')]
const names = (): string[] => rows().map((row) => row.querySelector('th')!.textContent!.trim())
const drawer = (): HTMLElement | null => page!.root.querySelector('.ui-detail-beside:not(.ui-detail-beside-leave-active), dialog[open]')
const name = (): string | undefined => drawer()?.querySelector('h2')?.textContent
const place = (): string | undefined => drawer()?.querySelector('.ui-detail-drawer__line')?.textContent
const button = (label: string): HTMLButtonElement => drawer()!.querySelector(`button[aria-label="${label}"]`)!
const sorted = (): string[] => page!.engine.store.tables.customers.map((row) => row.name).sort((a, b) => (a < b ? -1 : 1))

test('a press on a row opens it beside the list, by its name, and the next press goes to another', async () => {
  await show()
  const [first, second] = names()
  rows()[0]!.click()
  await settle()
  expect([drawer()!.tagName, name(), place()]).toEqual(['ASIDE', first, `1 of ${sorted().length}`])
  expect(rows()[0]!.getAttribute('aria-current')).toBe('true')
  rows()[1]!.click()
  await settle()
  expect([name(), rows()[1]!.getAttribute('aria-current'), rows()[0]!.getAttribute('aria-current')]).toEqual([second, 'true', null])
})

test('the arrows of the list lead the drawer along, but do not open it', async () => {
  await show()
  rows()[0]!.focus()
  key(document.activeElement!, 'ArrowDown')
  await settle()
  expect(drawer()).toBeNull()
  key(document.activeElement!, 'Enter')
  await settle()
  expect(name()).toBe(names()[1])
  rows()[1]!.focus()
  key(document.activeElement!, 'ArrowDown')
  await settle()
  expect(name()).toBe(names()[2])
})

for (const mode of ['offset', 'cursor'] as const) {
  test(`previous and next go over the edge of a page (${mode})`, async () => {
    await show({ mode })
    const all = mode === 'cursor' ? page!.engine.store.tables.orders.map((row) => row.number).sort() : sorted()
    rows()[2]!.click()
    await settle()
    button('Next one').click()
    await settle(8)
    expect([name(), names()[0], open.value]).toEqual([all[3], all[3]!, rows()[0]!.dataset['key']!])
    button('Previous one').click()
    await settle(8)
    expect([name(), names()[2]]).toEqual([all[2], all[2]!])
  })

  test(`back again before the next page has come: that one is not wanted any more (${mode})`, async () => {
    await show({ mode })
    rows()[2]!.click()
    await settle()
    const before = names()
    button('Next one').click()
    await nextTick()
    button('Previous one').click()
    await settle(8)
    expect([name(), names()]).toEqual([before[2], before])
  })
}

test('without room for both it comes over the list, and goes beside it when there is some', async () => {
  width = 700
  await show()
  rows()[1]!.click()
  await settle()
  expect([drawer()!.tagName, name()]).toEqual(['DIALOG', names()[1]])
  // The keys on its buttons work there, too.
  key(document.activeElement!, 'j')
  await settle()
  expect(name()).toBe(names()[2])
  key(document.activeElement!, 'k')
  await settle()
  width = 1100
  TestResizeObserver.reportAll()
  await settle()
  expect([drawer()!.tagName, name(), page!.root.querySelector('dialog')]).toEqual(['ASIDE', names()[1], null])
})

test('while somebody writes in the record it does not go to its other place', async () => {
  await show()
  rows()[1]!.click()
  await settle()
  const field = drawer()!.querySelector('.mail')!.appendChild(document.createElement('input'))
  field.focus()
  width = 700
  TestResizeObserver.last!.report()
  await settle()
  expect([drawer()!.tagName, document.activeElement === field]).toEqual(['ASIDE', true])
  field.blur()
  await settle()
  expect(drawer()!.tagName).toBe('DIALOG')
})

test('where the name of a row is a link, a press on the rest of it opens it here', async () => {
  await show({ rowTo: (row) => `/customers/${row.id}` })
  const [, second] = rows()
  second!.querySelector('td, th')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await settle()
  expect([name(), router.currentRoute.value.path]).toEqual([names()[1], '/'])
  second!.querySelector('a')!.click()
  await settle()
  expect(router.currentRoute.value.path).toBe(`/customers/${open.value}`)
})

test('where the name of a row is a link, the arrow keys open it as they go, and the focus stays in the list', async () => {
  await show({ rowTo: (row) => `/customers/${row.id}` })
  // jsdom shows no focus: here it came with a key.
  const matches = Element.prototype.matches
  Element.prototype.matches = function (selector) { return selector === ':focus-visible' ? this === document.activeElement : matches.call(this, selector) }
  try {
    rows()[0]!.querySelector('a')!.focus()
    for (const at of [1, 2]) {
      key(document.activeElement!, 'ArrowDown')
      await settle()
      expect([name(), document.activeElement?.tagName, document.activeElement?.textContent?.trim()]).toEqual([names()[at], 'A', names()[at]])
    }
  } finally {
    Element.prototype.matches = matches
  }
})

test('J and K step from anywhere, not out of a field', async () => {
  const { root } = await show()
  rows()[0]!.click()
  await settle()
  key(document.body, 'j')
  await settle()
  expect(name()).toBe(names()[1])
  key(document.body, 'k')
  await settle()
  expect(name()).toBe(names()[0])
  const field = root.appendChild(document.createElement('input'))
  key(field, 'j')
  await settle()
  expect(name()).toBe(names()[0])
})

test('J takes the focus along when it is on a row, and leaves it where it is elsewhere', async () => {
  await show()
  rows()[0]!.click()
  await settle()
  rows()[0]!.focus()
  key(rows()[0]!, 'j')
  await settle()
  expect((document.activeElement as HTMLElement).dataset['key']).toBe(rows()[1]!.dataset['key'])
  const close = button('Close')
  close.focus()
  key(close, 'j')
  await settle()
  expect(open.value).toBe(rows()[2]!.dataset['key']!)
  expect(document.activeElement === close).toBe(true)
})

test('at the end of the list there is no next one', async () => {
  await show()
  rows()[0]!.click()
  await settle()
  expect([button('Previous one').disabled, button('Next one').disabled]).toEqual([true, false])
})

test('one that is deleted while it is open says so, keeps its name, and the next one has come up to its place', async () => {
  const { engine } = await show()
  const [, second, third] = names()
  rows()[1]!.click()
  await settle()
  engine.store.remove('customers', String(open.value))
  await settle(8)
  expect([name(), place()]).toEqual([second, 'No longer in the list'])
  expect(drawer()!.textContent).toContain('Not found')
  expect(drawer()!.querySelector('.mail')).toBeNull()
  button('Next one').click()
  await settle()
  expect([name(), place()]).toEqual([third, `2 of ${sorted().length}`])
})

test('the row stands there until the read has answered, and without one the record before', async () => {
  await show()
  rows()[0]!.click()
  await Bun.sleep(0)
  expect(name()).toBe(names()[0])
  page!.unmount()
  await show({ row: false })
  rows()[0]!.click()
  await settle()
  const first = name()
  open.value = rows()[1]!.dataset['key']!
  await Promise.resolve()
  expect(name()).toBe(first)
  await settle()
  expect(name()).toBe(names()[1])
})

test('while the record before still stands there a press on it does nothing: it was meant for the next one', async () => {
  await show({ row: false })
  rows()[0]!.click()
  await settle()
  const pressed: string[] = []
  drawer()!.querySelector('.mail')!.addEventListener('click', () => pressed.push(name()!))
  page!.engine.show('slow')
  button('Next one').click()
  await settle(1)
  expect(name()).toBe(names()[0])
  drawer()!.querySelector<HTMLElement>('.mail')!.click()
  expect(pressed).toEqual([])
  button('Previous one').click()
  await settle(1)
  drawer()!.querySelector<HTMLElement>('.mail')!.click()
  expect(pressed).toEqual([names()[0]!])
})

test('from a button at the foot a step leads to the name: the next Enter does not put the next one on hold', async () => {
  await show({ foot: true })
  rows()[0]!.click()
  await settle()
  const hold = drawer()!.querySelector<HTMLElement>('.hold')!
  hold.focus()
  key(hold, 'j')
  await settle()
  expect([name(), document.activeElement === drawer()!.querySelector('h2')]).toEqual([names()[1], true])
})

test('the next page of the list is on its way: a press on the record does nothing, and when it does not come that is said here, with another try', async () => {
  await show()
  rows()[2]!.click()
  await settle()
  const [last, pressed] = [name(), [] as string[]]
  drawer()!.querySelector('.mail')!.addEventListener('click', () => pressed.push(name()!))
  page!.engine.show('slow')
  button('Next one').click()
  await settle(1)
  drawer()!.querySelector<HTMLElement>('.mail')!.click()
  expect([name(), pressed]).toEqual([last, []])
  page!.unmount()
  await show()
  rows()[2]!.click()
  await settle()
  page!.engine.show('error')
  button('Next one').click()
  await settle(8)
  expect([name(), drawer()!.querySelector('[role="alert"]')?.textContent]).toEqual([last, 'The next page of the list did not come.Retry'])
  page!.engine.show('normal')
  drawer()!.querySelector<HTMLElement>('[role="alert"] button')!.click()
  await settle(8)
  expect([name(), drawer()!.querySelector('[role="alert"]')]).toEqual([sorted()[3]!, null])
})

test('when another search takes the list away from it, it says so, and the next one is the first of the new rows', async () => {
  await show()
  rows()[0]!.click()
  await settle()
  const before = name()
  const other = sorted().at(-1)!
  search.value = other
  await settle(8)
  expect([name(), place()]).toEqual([before, 'Not among those shown'])
  button('Next one').click()
  await settle(4)
  expect([name(), place()]).toEqual([other, '1 of 1'])
})

test('who does not see it hears the name after a step, also when that comes late', async () => {
  await show({ row: false })
  rows()[0]!.click()
  await settle()
  page!.engine.show('slow')
  button('Next one').click()
  await Bun.sleep(900)
  const said = () => drawer()!.querySelector('[role="status"]')!.textContent
  expect(said()).not.toContain('of')
  page!.engine.show('normal')
  await Bun.sleep(2600)
  expect(said()).toBe(`${names()[1]}, 2 of ${sorted().length}`)
  await page!.pair.value.connection.call(calls.deleteCustomer, { id: rows()[1]!.dataset['key']! }, undefined)
  await Bun.sleep(600)
  expect(said()).toContain('Not found')
}, 10_000)

test('Escape closes it, and the focus goes to the row that was open last', async () => {
  await show()
  rows()[0]!.click()
  await settle()
  drawer()!.querySelector('h2')!.focus()
  key(document.activeElement!, 'ArrowDown')
  await settle()
  expect(name()).toBe(names()[1])
  key(document.activeElement!, 'Escape')
  await settle()
  expect([open.value, document.activeElement === rows()[1]]).toEqual([null, true])
})

test('opening is a step the way back takes back, going on is none, and a link opens it', async () => {
  await show({ sync: true })
  const [first, second] = rows().map((row) => row.dataset['key']!)
  await router.push('/?sort=-name&page=1')
  await settle()
  await router.push('/')
  await settle()
  rows()[0]!.click()
  await settle(6)
  expect(router.currentRoute.value.query['item']).toBe(first)
  button('Next one').click()
  await settle(6)
  expect(router.currentRoute.value.query['item']).toBe(second)
  router.back()
  await settle(6)
  expect([router.currentRoute.value.query['item'], open.value, router.currentRoute.value.fullPath]).toEqual([undefined, null, '/'])
  await router.push(`/?item=${second}`)
  await settle(6)
  expect([open.value, name()]).toEqual([second!, names()[1]])
})

test('the row of one that an address opens comes in sight, the row somebody pressed stays where it is', async () => {
  const brought: string[] = []
  const own = HTMLElement.prototype.scrollIntoView
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement): void { brought.push(this.dataset['key'] ?? this.tagName) }
  try {
    await show()
    const ids = rows().map((row) => row.dataset['key']!)
    rows()[1]!.focus()
    rows()[1]!.click()
    await settle()
    expect([open.value, brought]).toEqual([ids[1]!, []])
    open.value = null
    await settle()
    ;(document.activeElement as HTMLElement).blur()
    brought.length = 0
    open.value = ids[2]!
    await settle()
    expect(brought).toEqual([ids[2]!])
  } finally { HTMLElement.prototype.scrollIntoView = own }
})

test('closing takes the step of opening back, also where the application keeps settings of its own in the address; after another search it leaves the way back alone', async () => {
  await show({ sync: true })
  const before = history.state as unknown
  let back = 0
  router.back = () => { back += 1 }
  const close = async (state: { back: string; current: string }): Promise<number> => {
    back = 0
    rows()[0]!.click()
    await settle()
    history.replaceState(state, '')
    button('Close').click()
    await settle()
    open.value = null
    await settle()
    return back
  }
  try {
    expect(await close({ back: '/list?theme=dark', current: '/list?item=a&theme=dark' })).toBe(1)
    expect(await close({ back: '/list?theme=dark', current: '/list?item=a&search=x&theme=dark' })).toBe(0)
    expect(await close({ back: '/other', current: '/list?item=a' })).toBe(0)
  } finally { history.replaceState(before, '') }
})

test('coming back to the list by its address, where the shell has put the focus on the page, goes on at the row and not at the name', async () => {
  const { root } = await show({ sync: true })
  const holder = root as HTMLElement
  holder.tabIndex = -1
  holder.focus()
  holder.matches = () => true
  await router.push(`/?item=${rows()[1]!.dataset['key']}`)
  await settle(6)
  expect([name(), document.activeElement === drawer()!.querySelector('h2')]).toEqual([names()[1], false])
})

test('with the ids of a table of the page\'s own the focus finds its row, too, and the page can ask whether there is room', async () => {
  const id = ref<string | null>('b')
  let own: { beside: boolean } | null = null
  page = mount(defineComponent(() => () => h(DetailDrawer as Component, { 'ref': (ref: unknown) => { own = ref as typeof own }, 'modelValue': id.value, 'onUpdate:modelValue': (to: string | null) => { id.value = to }, 'ids': ['a', 'b'], 'item': { name: id.value }, 'title': 'Quote' }, {
    list: () => ['a', 'b'].map((key) => h('div', { 'data-key': key, 'tabindex': 0 }, key)),
  })))
  await settle()
  expect([own!.beside, name(), place()]).toEqual([true, 'Quote', '2 of 2'])
  drawer()!.querySelector<HTMLElement>('[aria-label="Close"]')!.focus()
  drawer()!.querySelector<HTMLElement>('[aria-label="Close"]')!.click()
  await settle()
  expect([id.value, (document.activeElement as HTMLElement).dataset['key']]).toEqual([null, 'b'])
})

test('closed from the start it says nothing; with nothing to do there is no foot', async () => {
  const said: string[] = []
  const id = ref<string | null>(null)
  page = mount(DetailDrawer as Component, () => ({ modelValue: id.value, item: { name: 'Hostel Gleis 4', held: false }, title: 'Hostel Gleis 4', onClose: () => said.push('close') }), { actions: ({ item }: { item: { held: boolean } }) => (item.held ? [h('button', 'Deliver again')] : []) })
  await settle()
  expect(said).toEqual([])
  id.value = 'c-4'
  await settle()
  expect([name(), drawer()!.querySelector('footer')]).toEqual(['Hostel Gleis 4', null])
  id.value = null
  await settle()
  expect(said).toEqual(['close'])
})

test('walkOf: the steps for a page that has only ids', () => {
  const to: TableKey[] = []
  const at = (id: TableKey | null) => walkOf([4, 5, 6], id, (next) => to.push(next))
  expect([at(4).previous, at(6).next, at(null).next]).toEqual([undefined, undefined, undefined])
  // An address has texts only.
  at('5').next!()
  at(5).previous!()
  expect([to, at(5).at, at(5).of]).toEqual([[6, 4], 1, 3])
  // One that a filter leaves out is none of them: it says so, and goes on to the first.
  expect(at(9)).toMatchObject({ at: undefined, elsewhere: true, previous: undefined })
  at(9).next!()
  expect(to.at(-1)).toBe(4)
  expect(walkOf([], 9, () => undefined).elsewhere).toBeUndefined()
})

test('the focus goes with the steps: on the name, from a control of the record to the name, and from row to row', async () => {
  await show()
  rows()[0]!.click()
  await settle()
  const heading = (): HTMLElement => drawer()!.querySelector('h2')!
  heading().focus()
  for (const step of [1, 2]) {
    key(document.activeElement!, 'ArrowDown')
    await settle()
    expect([name(), document.activeElement === heading()]).toEqual([names()[step], true])
  }
  const mail = drawer()!.querySelector<HTMLElement>('.mail')!
  mail.tabIndex = 0
  mail.focus()
  key(document.activeElement!, 'k')
  await settle()
  expect([name(), document.activeElement === heading()]).toEqual([names()[1], true])
  rows()[1]!.focus()
  key(document.activeElement!, 'j')
  await settle()
  expect(document.activeElement === rows()[2]).toBe(true)
  // Over the edge of the page, where the row comes with the answer.
  key(document.activeElement!, 'j')
  await settle(8)
  expect([name(), document.activeElement === rows()[0]]).toEqual([names()[0], true])
})

test('on a phone the sheet keeps the height of the highest record, so that the button stays under the finger', async () => {
  width = 358
  let high = 500
  const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => high })
  try {
    await show()
    rows()[0]!.click()
    await settle()
    const least = (): string => drawer()!.querySelector<HTMLElement>('.ui-detail-drawer__way')!.style.minHeight
    expect(least()).toBe('')
    button('Next one').click()
    await settle()
    expect(least()).toBe('500px')
    high = 300
    button('Next one').click()
    await settle()
    expect(least()).toBe('500px')
  } finally {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', own)
  }
})

test('over the list the heading is there before the name is read, and is the same one afterwards: it has the focus from the start', async () => {
  width = 358
  const { engine } = await show({ row: false })
  engine.show('slow')
  open.value = rows()[1]!.dataset['key']!
  await settle(2)
  const heading = drawer()!.querySelector('h2')!
  expect([heading.textContent, heading.querySelector('.ui-skeleton') !== null, heading.hasAttribute('autofocus')]).toEqual(['', true, true])
  engine.show('normal')
  await Bun.sleep(2600)
  await settle()
  expect([name(), drawer()!.querySelector('h2') === heading]).toEqual([names()[1], true])
}, 10_000)

test('the list knows what a record will take beside it, so that its rows do not go down when one opens', async () => {
  let taken = (): number => -1
  const Probe = defineComponent(() => {
    taken = inject(roomTaken)!
    return () => h('p')
  })
  const id = ref<string | null>(null)
  page = mount(defineComponent(() => () => h(DetailDrawer as Component, { modelValue: id.value, item: { name: 'A-2219' }, title: 'A-2219' }, { list: () => h(Probe) })))
  await settle()
  expect(taken()).toBeCloseTo(0.34 * 1100)
  id.value = 'a'
  await settle()
  expect(taken()).toBe(0)
  width = 700
  TestResizeObserver.last?.report()
  id.value = null
  await settle()
  expect(taken()).toBe(0)
})

test('the list hears that a record stands beside it until that has left', async () => {
  const id = ref<string | null>('a')
  const heard: boolean[] = []
  page = mount(defineComponent(() => () => h(DetailDrawer as Component, { modelValue: id.value, item: { name: 'A-2219' }, title: 'A-2219' }, { list: ({ stands }: { stands: boolean }) => { heard.push(stands); return h('p') } })))
  await settle()
  expect(heard.at(-1)).toBe(true)
  id.value = null
  await nextTick()
  expect([heard.at(-1), page.root.querySelector('.ui-detail-beside') !== null]).toEqual([true, true])
  for (let wait = 0; wait < 50 && page.root.querySelector('.ui-detail-beside'); wait++) await Bun.sleep(10)
  await settle()
  expect([heard.at(-1), page.root.querySelector('.ui-detail-beside')]).toEqual([false, null])
})

test('a value that was refused is there again, with the reason, when somebody comes back to its record', async () => {
  await show({ save: async () => { throw Object.assign(new Error('no'), { status: 422, code: 'invalid', fields: { email: 'This address does not take mail.' } }) } })
  open.value = String(page!.engine.store.tables.customers.find((row) => row.name === names()[0])!.id)
  await settle()
  button('Change Mail').click(); await settle()
  const field = () => drawer()!.querySelector<HTMLInputElement>('input[name="email"]')
  field()!.value = 'bo@li.com'; field()!.dispatchEvent(new Event('input', { bubbles: true })); await settle()
  field()!.form!.requestSubmit(); await settle()
  button('Next one').click(); await settle()
  expect(field()).toBeNull()
  button('Previous one').click(); await settle()
  expect([field()?.value, drawer()!.textContent!.includes('This address does not take mail.')]).toEqual(['bo@li.com', true])
})
