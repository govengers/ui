// SearchTable mounted (D69): rows stay on screen while a changed query loads (livewire D76), and the
// empty slot hears `stale` meanwhile; no row of an ended connection stays; clearSearch() drops a text
// still in the debounce.
import { afterEach, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, ref, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { createLivePair, type LivePair } from '../../../demo/src/api/runtime'
import { live } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import FacetFilter from '../FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause } from '../FacetFilter/facets'
import { forgetWays, wayOf } from '../../way'
import SearchTable from './SearchTable.vue'

let table: Mounted | undefined
afterEach(() => {
  table?.unmount()
  table = undefined
})

test('an ended connection keeps no row on screen, before any new pair', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id' }))
  await settle()
  expect(table.root.querySelectorAll('.ui-table__row').length).toBeGreaterThan(0)
  table.pair.value.end()
  await settle()
  expect(table.root.querySelectorAll('.ui-table__row').length).toBe(0)
})

test('a changed search keeps the rows on screen, busy but no placeholders, until its first page', async () => {
  const filter = ref<{ search?: string }>({})
  table = mount(SearchTable as Component, () => ({ target: live.customers, filter: filter.value, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id' }))
  await settle()
  const before = table.root.querySelectorAll('.ui-table__row').length
  expect(before).toBeGreaterThan(1)
  filter.value = { search: 'no customer is named like this' }
  await nextTick()
  await nextTick()
  expect(table.root.querySelector('.ui-table__waiting')).toBeNull()
  expect(table.root.querySelector('table')!.getAttribute('aria-busy')).toBe('true')
  expect(table.root.querySelectorAll('.ui-table__row').length).toBe(before)
  await settle()
  expect(table.root.querySelectorAll('.ui-table__row').length).toBe(0)
})

test('under the rows of the filter before no sum of the new one: `total-` slots hear that they are old, another page is no other question', async () => {
  const filter = ref<{ search?: string }>({})
  const heard: boolean[] = []
  table = mount(SearchTable as Component, () => ({ target: live.customers, filter: filter.value, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: 3 }), { 'total-name': ({ old }: { old: boolean }) => { heard.push(old); return 'Total' } } as never)
  await settle()
  table.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Next"]')!.click()
  await settle()
  expect(heard).not.toContain(true)
  filter.value = { search: 'e' }
  await nextTick()
  await nextTick()
  expect(heard.at(-1)).toBe(true)
  await settle()
  expect(heard.at(-1)).toBe(false)
})

test('columns that change with the filter come with its rows, all others at once', async () => {
  const filter = ref<{ search?: string }>({})
  const columns = ref([{ key: 'name', label: 'Name' }, { key: 'status', label: 'Status' }])
  table = mount(SearchTable as Component, () => ({ target: live.customers, filter: filter.value, columns: columns.value, rowKey: 'id' }))
  const heads = () => [...table!.root.querySelectorAll('th[data-column]')].map((each) => each.getAttribute('data-column'))
  await settle()
  filter.value = { search: 'e' }
  columns.value = [{ key: 'name', label: 'Name' }]
  await nextTick()
  await nextTick()
  expect(heads()).toEqual(['name', 'status'])
  await settle()
  expect(heads()).toEqual(['name'])
  columns.value = [{ key: 'name', label: 'Name' }, { key: 'city', label: 'City' }]
  await nextTick()
  expect(heads()).toEqual(['name', 'city'])
})

test('another list, of another tab: the rows before stay with their columns and boxes until its own are there, in its own order', async () => {
  const tab = ref<'all' | 'none' | 'berlin'>('all')
  const filters = { all: {}, none: { where: { and: [{ field: 'name', op: 'eq', value: 'nobody' }] } }, berlin: { search: 'e' } }
  table = mount(SearchTable as Component, () => ({
    'target': live.customers, 'of': tab.value, 'filter': filters[tab.value], 'columns': tab.value === 'all' ? [{ key: 'name', label: 'Name' }, { key: 'revenue', label: 'Revenue', sortable: true }] : [{ key: 'name', label: 'Name', sortable: true }],
    'rowKey': 'id', 'selectable': tab.value === 'all', 'defaultSort': tab.value === 'all' ? { key: 'revenue', direction: 'desc' } : { key: 'name', direction: 'asc' }, 'emptyTitle': `Nobody in ${tab.value}`,
  }))
  const { root } = table
  const heads = () => [...root.querySelectorAll('th[data-column]')].map((each) => each.getAttribute('data-column'))
  const boxes = () => root.querySelectorAll('.ui-table__row .ui-checkbox').length
  await settle()
  const before = names(root)
  tab.value = 'berlin'
  await nextTick()
  await nextTick()
  expect([heads(), boxes(), names(root)]).toEqual([['name', 'revenue'], before.length, before])
  await settle()
  expect([heads(), boxes()]).toEqual([['name'], 0])
  expect(names(root)).toEqual([...names(root)].sort(byName))
  expect(names(root)).not.toEqual(before)
  // An empty one says so, and the next one does not say it of itself before it knows.
  tab.value = 'none'
  await settle()
  expect(root.textContent).toContain('Nobody in none')
  tab.value = 'all'
  await nextTick()
  await nextTick()
  expect(root.textContent).not.toContain('Nobody')
  expect(root.querySelector('tbody[aria-hidden="true"]')).not.toBeNull()
  await settle()
  expect(names(root)).toEqual(before)
})

const sortable = [{ key: 'name', label: 'Name', sortable: true }, { key: 'revenue', label: 'Revenue', sortable: true }]
const revenues = (root: HTMLElement) => [...root.querySelectorAll('.ui-table__row')].map((row) => Number(row.querySelectorAll('td')[0]!.textContent))
const names = (root: HTMLElement) => [...root.querySelectorAll('.ui-table__row')].map((row) => row.querySelector('th')!.textContent!.trim())
const byName = (left: string, right: string) => left.localeCompare(right, 'en')
const head = (root: HTMLElement, label: string) => [...root.querySelectorAll<HTMLButtonElement>('thead button')].find((button) => button.textContent === label)!

test('rows of one name are told apart where they are ticked, as on the Table', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', selectable: true, rowName: (row: { id: string; name: string }) => `${row.name}, ${row.id}` }))
  await settle()
  const [box] = table.root.querySelectorAll('.ui-table__row .ui-checkbox')
  expect(box!.textContent).toMatch(/^Select .+, .+$/)
})

test('the first load shows as many placeholder rows as the page holds', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', pageSize: 7 }))
  await nextTick()
  expect(table.root.querySelectorAll('tbody[aria-hidden="true"] tr').length).toBe(7)
  expect(table.root.querySelectorAll('tbody[aria-hidden="true"] .ui-skeleton').length).toBe(14)
  await settle()
  expect(table.root.querySelector('tbody[aria-hidden="true"]')).toBeNull()
})

test('a press on a head changes the read\'s sort', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', pageSize: 50 }))
  await settle()
  const up = () => [...revenues(table!.root)].sort((a, b) => a - b)
  expect(revenues(table.root)).not.toEqual(up())
  head(table.root, 'Revenue').click()
  await settle()
  expect(revenues(table.root)).toEqual(up())
  head(table.root, 'Revenue').click()
  await settle()
  expect(revenues(table.root)).toEqual(up().reverse())
  head(table.root, 'Name').click()
  await settle()
  expect(names(table.root)).toEqual([...names(table.root)].sort(byName))
})

test('searchLabel names the search box, which is there only when it is asked for', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id' }))
  await settle()
  expect(table.root.querySelector('input[name="search"]')).toBeNull()
  table.unmount()
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', searchable: true, searchLabel: 'Search customers' }))
  const search = table.root.querySelector<HTMLInputElement>('input[name="search"]')!
  expect([search.getAttribute('aria-label'), search.placeholder]).toEqual(['Search customers', 'Search customers'])
})

test('a refused read keeps the search box, says why in the table and reads again on Retry', async () => {
  const refused = ref(true)
  table = mount(SearchTable as Component, () => ({ target: live.customers, filter: refused.value ? { where: { field: 'nothing', op: 'eq', value: 1 } } : {}, columns: sortable, rowKey: 'id', searchable: true }))
  await settle(6)
  const alert = () => table!.root.querySelector('tbody [role="alert"]')
  expect([alert()?.querySelector('button')?.textContent?.trim(), table.root.querySelector('input[name="search"]') !== null]).toEqual(['Retry', true])
  // A sentence for a person: the engine's own word for it ("internal", "invalid_query") is not one.
  expect(alert()!.textContent!.replace('Retry', '').trim()).toMatch(/^[A-Z].* .*\.$/)
  refused.value = false
  await settle(6)
  expect([alert(), table.root.querySelectorAll('.ui-table__row').length > 0]).toEqual([null, true])
})

test('the empty slot hears stale while a changed query loads, and not once its first page arrived', async () => {
  const filter = ref<{ search?: string }>({ search: 'no customer is named like this' })
  table = mount(SearchTable as Component, () => ({ target: live.customers, filter: filter.value, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id' }),
    { empty: ({ stale }: { stale: boolean }) => h('p', { class: 'empty' }, String(stale)) })
  const empty = () => table!.root.querySelector('.empty')?.textContent
  await settle()
  expect(empty()).toBe('false')
  filter.value = { search: 'nor is anyone named like this' }
  await nextTick()
  await nextTick()
  expect(empty()).toBe('true')
  await settle()
  expect(empty()).toBe('false')
})

test('clearSearch() through a template ref empties the box and the search, a text still in the debounce included', async () => {
  const list = ref<{ clearSearch(): void } | null>(null)
  const searches: string[] = []
  const Host = defineComponent({
    setup: () => () => h(SearchTable as Component, {
      ref: list, target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', searchable: true,
      'onUpdate:search': (text: string) => searches.push(text),
    }),
  })
  table = mount(Host)
  await settle()
  jest.useFakeTimers()
  const box = table.root.querySelector<HTMLInputElement>('input[name="search"]')!
  box.value = 'ab'
  box.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  list.value!.clearSearch()
  jest.advanceTimersByTime(300)
  await nextTick()
  await nextTick()
  expect([box.value, searches.includes('ab')]).toEqual(['', false])
})

test('whoever leaves the box has said all of it: the search does not wait for the rest of the debounce', async () => {
  const searches: string[] = []
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', searchable: true, 'onUpdate:search': (text: string) => searches.push(text) }))
  await settle()
  const box = table.root.querySelector<HTMLInputElement>('input[name="search"]')!
  box.focus()
  box.value = 'ab'
  box.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  expect(searches).toEqual([])
  box.blur()
  expect(searches).toEqual(['ab'])
})

test('a page whose rows all left steps back to the last page instead of standing empty past it', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: 3 }))
  const { customers } = table.engine.store.tables
  for (const customer of customers.slice(7)) table.engine.store.remove('customers', customer.id)
  await settle()
  /** The pages, the current one in brackets. */
  const pageText = () => [...table!.root.querySelectorAll('.ui-pagination__pages .ui-pagination__page')].map(page => (page.hasAttribute('aria-current') ? `[${page.textContent}]` : page.textContent)).join(' ')
  expect(pageText()).toBe('[1] 2 3')
  // Vue drops a click stamped in the millisecond its button's listener was attached: let the clock move.
  await new Promise((resolve) => setTimeout(resolve, 2))
  table.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Page 3"]')!.click()
  await settle()
  expect([pageText(), table.root.querySelectorAll('.ui-table__row').length]).toEqual(['1 2 [3]', 1])
  table.engine.store.remove('customers', customers.at(-1)!.id)
  await settle()
  expect([pageText(), table.root.querySelectorAll('.ui-table__row').length]).toEqual(['1 [2]', 3])
})

test('another page brings the head of the list back into sight when its rows are there; a push does not, nor a key', async () => {
  const seen: string[] = []
  const own = HTMLElement.prototype.scrollIntoView
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement, options?: boolean | ScrollIntoViewOptions) { seen.push(`${this.className} ${JSON.stringify(options)}`) }
  try {
    table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: 3 }))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 2))
    const next = table.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Next"]')!
    next.click()
    await nextTick()
    expect(seen).toEqual([])
    await settle()
    expect(seen).toEqual(['ui-search-table__head {"block":"nearest"}'])
    const { customers } = table.engine.store.tables
    for (const customer of customers.slice(3, 6)) table.engine.store.remove('customers', customer.id)
    await settle()
    expect(seen).toHaveLength(1)
    // Where the focus is seen it stays in sight.
    next.focus()
    next.click()
    await settle()
    expect([seen.length, document.activeElement === next]).toEqual([1, true])
  } finally { HTMLElement.prototype.scrollIntoView = own }
})

test('the emptied last page shows placeholders, never the empty slot, until it stepped back', async () => {
  const emptied: string[] = []
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: 3 }), {
    empty: () => (emptied.push('empty'), h('p', 'No results')),
  })
  const { customers } = table.engine.store.tables
  for (const customer of customers.slice(7)) table.engine.store.remove('customers', customer.id)
  await settle()
  await new Promise((resolve) => setTimeout(resolve, 2))
  table.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Page 3"]')!.click()
  await settle()
  expect(table.root.querySelectorAll('.ui-table__row').length).toBe(1)
  table.engine.store.remove('customers', customers.at(-1)!.id)
  await settle()
  expect([table.root.querySelector('.ui-pagination [aria-current]')?.textContent, table.root.querySelectorAll('.ui-table__row').length, emptied]).toEqual(['2', 3, []])
})

/** A pair whose list totals are capped at 11, as a server's count cap answers (livewire D14: at most CountCap + 1). */
function cappedPair(view: Mounted, most = 11): LivePair {
  const cap = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(cap)
    if (value === null || typeof value !== 'object') return value
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, key === 'total' && typeof inner === 'number' ? Math.min(inner, most) : cap(inner)]))
  }
  const Server = view.engine.WebSocket as unknown as new (url: string) => { emit(frame: unknown): void }
  class Capped extends Server {
    override emit(frame: unknown): void {
      super.emit(cap(frame))
    }
  }
  return createLivePair({
    identity: () => 'test:ada',
    client: { baseURL: '/api/v1', fetch: view.engine.fetch },
    connection: { url: 'ws://fake/api/v1/socket', WebSocket: Capped as never, reconnectDelay: 0 },
  })
}

/** SearchTable with the URL sync on, mounted once the test has pushed its URL. */
function routed(pair?: (view: Mounted) => LivePair): { view: Mounted; router: () => Router; show: () => void } {
  let router: Router | undefined
  const ready = ref(false)
  const Host = defineComponent({
    setup() {
      router = useRouter()
      return () => (ready.value ? h(SearchTable as Component, { target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: 3, syncQuery: true }) : null)
    },
  })
  const view = mount(Host)
  if (pair) view.pair.value = pair(view)
  return { view, router: () => router!, show: () => (ready.value = true) }
}

test('a page that has rows stays, although a capped total puts it past the last page', async () => {
  const { view, router, show } = routed(cappedPair)
  table = view
  await router().push('/?page=6')
  show()
  await settle(8)
  expect([view.root.querySelectorAll('.ui-table__row').length, router().currentRoute.value.query['page']]).toEqual([3, '6'])
})

test('a number that stands over the list is not said again under it, unless a search or a second page makes it another one', async () => {
  const [known, search, pageSize] = [ref(0), ref(''), ref(100)]
  const open = (): Mounted => mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: pageSize.value, search: search.value, knownTotal: known.value }))
  table = open()
  known.value = table.engine.store.tables.customers.length
  await nextTick()
  expect(table.root.querySelectorAll('.ui-table__waiting')).toHaveLength(known.value)
  await settle(8)
  expect(table.root.querySelectorAll('.ui-table__row')).toHaveLength(known.value)
  expect(table.root.querySelector('.ui-pagination')).toBeNull()
  search.value = table.engine.store.tables.customers[0]!.name
  await settle(8)
  expect(table.root.querySelector('.ui-pagination')).not.toBeNull()
  table.unmount()
  search.value = ''
  pageSize.value = 25
  table = open()
  await settle(8)
  expect(table.root.querySelector('.ui-pagination')).not.toBeNull()
})

test('with the cap of the server given, the pager says that there are more, leads on past it and knows the end when it is there', async () => {
  const view = table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: 3, countCap: 10, noun: () => 'customers' }))
  const all = view.engine.store.tables.customers.length
  view.pair.value = cappedPair(view)
  await settle(8)
  const pager = () => view.root.querySelector('.ui-pagination')!
  const next = () => pager().querySelector<HTMLButtonElement>('button[aria-label="Next"]')!
  const range = () => pager().querySelector('.ui-pagination__range')!.textContent
  expect(range()).toBe('1–3 of 10+ customers')
  for (let page = 1; page * 3 < all; page++) {
    expect(next().disabled).toBe(false)
    next().click()
    await settle(8)
  }
  const last = Math.ceil(all / 3)
  if (all % 3 !== 0) expect([range(), next().disabled]).toEqual([`${last * 3 - 2}–${all} of ${all} customers`, true])
  expect([pager().querySelector('[aria-current]')!.textContent, view.root.querySelectorAll('.ui-table__row').length]).toEqual([String(last), all - (last - 1) * 3])
})

test('a next page that does not come leaves the rows, their range and the way back', async () => {
  const view = table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: 3 }))
  await settle()
  const before = names(view.root)
  view.engine.show('error')
  view.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Next"]')!.click()
  await settle()
  expect([names(view.root), view.root.querySelector('.ui-pagination__range')!.textContent!.startsWith('1–3 of')]).toEqual([before, true])
  // The pager stands where the rows are, and the next press asks for the same page again.
  expect(view.root.querySelector('.ui-pagination [aria-current]')!.textContent).toBe('1')
  view.engine.show('normal')
  view.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Next"]')!.click()
  await settle()
  expect([names(view.root).length, view.root.querySelector('.ui-pagination [aria-current]')!.textContent]).toEqual([3, '2'])
  expect(names(view.root)).not.toEqual(before)
})

test('a server that gives fewer rows to a page than were asked for: the pages are counted in what it gives', async () => {
  const view = table = mount(SearchTable as Component, () => ({ target: live.orders, columns: [{ key: 'number', label: 'Order' }], rowKey: 'id', pageSize: 400 }))
  await settle()
  const all = view.engine.store.tables.orders.length
  expect(all).toBeGreaterThan(100)
  const range = () => view.root.querySelector('.ui-pagination__range')!.textContent
  expect([view.root.querySelectorAll('.ui-table__row').length, range()]).toEqual([100, `1–100 of ${all.toLocaleString('en')}`])
  await new Promise((resolve) => setTimeout(resolve, 2))
  view.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Next"]')!.click()
  await settle()
  expect(range()).toBe(`101–${Math.min(200, all)} of ${all.toLocaleString('en')}`)
})

test('by cursor a new search keeps the rows that are read until its own have come, and says which they are', async () => {
  const search = ref('')
  const view = table = mount(SearchTable as Component, () => ({ target: live.orders, columns: [{ key: 'number', label: 'Order' }], rowKey: 'id', pageSize: 3, mode: 'cursor', search: search.value, noun: () => 'orders' }))
  await settle()
  const range = () => view.root.querySelector('.ui-pagination__range')?.textContent
  await new Promise((resolve) => setTimeout(resolve, 2))
  view.root.querySelectorAll<HTMLButtonElement>('.ui-pagination button')[1]!.click()
  await settle()
  const second = names(view.root)
  expect(range()).toStartWith('4–6')
  search.value = second[0]!
  await nextTick()
  await nextTick()
  expect(names(view.root)).toEqual(second)
  await settle()
  expect([names(view.root), range()?.startsWith('1–')]).toEqual([[second[0]!], true])
})

test('the same without a total: the rows stay, Next waits for the retry, and Previous leads back', async () => {
  const view = table = mount(SearchTable as Component, () => ({ target: live.orders, columns: [{ key: 'number', label: 'Order' }], rowKey: 'id', pageSize: 3, mode: 'cursor' }))
  await settle()
  const button = (nth: number) => view.root.querySelectorAll<HTMLButtonElement>('.ui-pagination button')[nth]!
  const first = names(view.root)
  button(1).click()
  await settle()
  const second = names(view.root)
  expect(second).not.toEqual(first)
  view.engine.show('error')
  button(1).click()
  await settle()
  expect([names(view.root), button(0).disabled, button(1).disabled]).toEqual([second, false, true])
  button(0).click()
  await settle()
  expect(names(view.root)).toEqual(first)
})

test('a list whose connection ended keeps its page', async () => {
  const { view, router, show } = routed()
  table = view
  await router().push('/?page=3')
  show()
  await settle(8)
  expect(view.root.querySelector('.ui-pagination [aria-current]')?.textContent).toBe('3')
  view.pair.value.end()
  await settle()
  expect([router().currentRoute.value.query['page'], view.root.querySelectorAll('.ui-table__row').length]).toEqual(['3', 0])
})

test('the address changes the list that is there: the menu, a link and Back; a key of somebody else does not', async () => {
  let router: Router | undefined
  const Host = defineComponent({
    setup() {
      router = useRouter()
      return () => h(SearchTable as Component, { target: live.customers, columns: sortable, rowKey: 'id', pageSize: 3, searchable: true, syncQuery: true })
    },
  })
  table = mount(Host)
  const box = () => table!.root.querySelector<HTMLInputElement>('input[name="search"]')!.value
  const at = () => table!.root.querySelector('.ui-pagination [aria-current]')?.textContent
  await router!.push('/?search=a&page=2&sort=-name')
  await settle(8)
  expect([box(), at(), router!.currentRoute.value.query]).toEqual(['a', '2', { search: 'a', page: '2', sort: '-name' }])
  expect(names(table.root)).toEqual([...names(table.root)].sort(byName).reverse())
  await router!.push('/?search=a&page=2&sort=-name&item=c-1')
  await settle(8)
  expect([box(), at(), router!.currentRoute.value.query['item']]).toEqual(['a', '2', 'c-1'])
  await router!.push('/')
  await settle(8)
  expect([box(), at(), router!.currentRoute.value.query]).toEqual(['', '1', {}])
})

test('all that match can be chosen, the actions hear of it with the filter, and another search ends it', async () => {
  const heard: unknown[] = []
  const search = ref('')
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', pageSize: 3, selectable: true, selectMatching: true, search: search.value, filter: { where: { field: 'status', op: 'eq', value: 'active' } } }),
    { bulk: ((scope: { allMatching: boolean; filter: unknown }) => { heard.push([scope.allMatching, scope.filter]); return null }) as never })
  await settle()
  const total = table.engine.store.tables.customers.filter((each) => each.status === 'active').length
  table.root.querySelector<HTMLInputElement>('thead input')!.click()
  await settle(1)
  const offer = [...table.root.querySelectorAll<HTMLButtonElement>('.ui-selection-bar .ui-button')].find((button) => button.textContent!.trim() === `Select all ${total}`)!
  offer.click()
  await settle(1)
  expect(heard.at(-1)).toEqual([true, { where: { field: 'status', op: 'eq', value: 'active' } }])
  search.value = 'a'
  await settle()
  expect(heard.at(-1)).toEqual([false, { where: { field: 'status', op: 'eq', value: 'active' }, search: 'a' }])
})

test('a search says what it found, also to those who do not see it: a number, or that nothing matches', async () => {
  const search = ref('')
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', searchable: true, search: search.value }))
  const said = () => table!.root.querySelector('.ui-search-table > [role="status"]')!.textContent
  await settle()
  expect(said()).toBe('')
  search.value = 'zzzz'
  await settle()
  expect([said(), table.root.querySelector('tbody')!.textContent]).toEqual(['Nothing matches “zzzz”', expect.stringContaining('Nothing matches “zzzz”')])
  search.value = table.engine.store.tables.customers[0]!.name
  await settle()
  expect(said()).toBe('1 result')
})

test('Down in the search leads to the first row, not in a word that is still being composed, and nowhere without rows', async () => {
  const search = ref('')
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', searchable: true, search: search.value, rowTo: (row: { id: string }) => `/customers/${row.id}` }))
  await settle()
  const box = table.root.querySelector<HTMLInputElement>('input[type="search"]')!
  const down = (init: KeyboardEventInit = {}): string => {
    box.focus()
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true, ...init }))
    return document.activeElement === box ? 'search' : document.activeElement === table!.root.querySelector('tbody a') ? 'first row' : 'elsewhere'
  }
  expect([down({ isComposing: true }), down({ altKey: true }), down()]).toEqual(['search', 'search', 'first row'])
  search.value = 'zzzz'
  await settle()
  expect(down()).toBe('search')
})

test('Down in the search takes along which row is current, and makes none current where none was', async () => {
  const current = ref<string | null>(null)
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', searchable: true, current: current.value, 'onUpdate:current': (key: string | null) => { current.value = key } }))
  await settle()
  const [first, second] = [...table.root.querySelectorAll<HTMLElement>('tbody [data-key]')].map(({ dataset }) => dataset['key']!)
  const down = async (): Promise<void> => {
    const box = table!.root.querySelector<HTMLInputElement>('input[type="search"]')!
    box.focus()
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await settle()
  }
  await down()
  expect(current.value).toBeNull()
  current.value = second!
  await settle()
  await down()
  expect(current.value).toBe(first!)
})

test('Down while the search is still on its way waits for its rows, and stays for another letter', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', searchable: true, rowTo: (row: { id: string }) => `/customers/${row.id}` }))
  await settle()
  const box = table.root.querySelector<HTMLInputElement>('input[type="search"]')!
  const type = (text: string): void => { box.value = text; box.dispatchEvent(new Event('input', { bubbles: true })) }
  const down = (): boolean => box.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
  const wanted = table.engine.store.tables.customers.at(-1)!.name
  box.focus()
  type(wanted)
  await nextTick()
  down()
  expect(document.activeElement).toBe(box)
  await settle()
  expect(document.activeElement!.textContent).toContain(wanted)

  box.focus()
  type('zz')
  await nextTick()
  down()
  type('')
  await settle()
  expect(document.activeElement).toBe(box)
})

test('beside what it opens a plain press on the name opens the row as one beside the name does; a key held, Enter and a second press lead to the page, and without `open` the name is a link', async () => {
  const open = ref<string | null | undefined>(null)
  let router!: Router
  const asked: string[] = []
  table = mount(defineComponent({ setup: () => { router = useRouter(); return () => h(SearchTable as Component, { target: live.customers, columns: sortable, rowKey: 'id', open: open.value, 'onUpdate:open': (id: string | null) => { open.value = id }, rowTo: (row: { id: string }) => `/customers/${row.id}` }) } }))
  await settle()
  router.beforeEach((to) => { asked.push(to.path); return false })
  const names = () => [...table!.root.querySelectorAll<HTMLAnchorElement>('tbody a[data-stop]')]
  const press = async (at: number, init: MouseEventInit = {}): Promise<boolean> => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init })
    names()[at]!.dispatchEvent(event)
    await settle(2)
    return event.defaultPrevented
  }
  const [first, second] = names().map((link) => link.getAttribute('href')!)
  await press(1)
  expect([`/customers/${open.value}`, asked, document.activeElement === names()[1]]).toEqual([second!, [], true])
  // The browser opens the other tab: neither the row nor the router takes the press.
  expect([await press(0, { ctrlKey: true }), `/customers/${open.value}`, asked]).toEqual([false, second!, []])
  await press(0, { detail: 0 })
  expect(asked).toEqual([first!])
  await press(1, { detail: 2 })
  expect(asked).toEqual([first!, second!])
  open.value = undefined
  await settle(2)
  await press(0)
  expect(asked).toEqual([first!, second!, first!])
})

test('what this person may not see has no Retry; groups, sums, links and rows that open go through to the Table', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.billing, columns: sortable, rowKey: 'id' }))
  await settle(6)
  expect([table.root.querySelector('tbody')!.textContent!.includes('You are not allowed to see this'), table.root.querySelector('tbody button')]).toEqual([true, null])
  table.unmount()
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', groupBy: 'status', rowTo: (row: { id: string }) => `/customers/${row.id}`, hasDetail: () => true, rowAttrs: (row: { id: string }) => ({ 'data-drag-item': row.id }) }),
    { 'total-revenue': (({ rows }: { rows: unknown[] }) => `${rows.length} rows`) as never, detail: (() => 'more') as never })
  await settle()
  expect([table.root.querySelectorAll('.ui-table__group').length > 1, table.root.querySelector('tfoot')!.textContent, table.root.querySelector('th a')!.getAttribute('href')!.startsWith('/customers/'), table.root.querySelectorAll('.ui-table__open').length, table.root.querySelectorAll('tr[data-drag-item]').length]).toEqual([true, 'Total25 rows', true, 25, 25])
})

/** SearchTable with a FacetFilter in its bar, on a page of its own under an address. */
async function openWith(url: string, props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}): Promise<{ router: Router; clauses: { value: FacetClause[] }; list: { value: { clearFilters(): void } | null } }> {
  let router!: Router
  const ready = ref(false)
  const clauses = ref<FacetClause[]>([])
  const list = ref<{ clearFilters(): void } | null>(null)
  const facets = [{ key: 'status', label: 'Status' }]
  table = mount(defineComponent({
    setup() {
      router = useRouter()
      return () => (ready.value ? h(SearchTable as Component, { ref: list, target: live.customers, columns: sortable, rowKey: 'id', pageSize: 5, searchable: true, syncQuery: true, filter: toFilterDocument(clauses.value), ...props }, {
        toolbar: () => h(FacetFilter, { 'facets': facets, 'modelValue': clauses.value, 'syncQuery': true, 'onUpdate:modelValue': (next: FacetClause[]) => (clauses.value = next) }), ...slots,
      }) : null)
    },
  }))
  await router.push(url)
  ready.value = true
  await settle(8)
  return { router, clauses, list }
}
const at = () => table!.root.querySelector('.ui-pagination [aria-current]')?.textContent
const pressed = async (selector: string): Promise<void> => {
  table!.root.querySelector<HTMLElement>(selector)!.click()
  await settle(8)
}

test('a link with a filter, a page and its size opens there, and the way back finds the page again', async () => {
  const { router, clauses } = await openWith('/customers?status=active&page=3&size=10')
  expect([at(), table!.root.querySelectorAll('.ui-table__row').length, router.currentRoute.value.query]).toEqual(['3', 10, { status: 'active', page: '3', size: '10' }])
  await router.push('/customers?status=churned')
  await settle(8)
  expect([at(), clauses.value[0]?.values]).toEqual(['1', ['churned']])
  router.back()
  await settle(8)
  expect([at(), clauses.value[0]?.values, router.currentRoute.value.query['page']]).toEqual(['3', ['active'], '3'])
  // Another filter begins at the first page, and the address says so.
  clauses.value = [{ key: 'status', values: ['active', 'onHold'] }]
  await settle(8)
  expect([at(), router.currentRoute.value.query]).toEqual(['1', { status: 'active,onHold', size: '10' }])
})

test('with a way the page of a record knows the list as it was left', async () => {
  const { router } = await openWith('/customers?status=onHold&size=10', { way: 'customers' })
  expect(wayOf('customers')).toMatchObject({ address: '/customers?status=onHold&size=10', before: 0, total: 6, size: 10 })
  expect(wayOf('customers')!.ids).toHaveLength(6)
  await router.push('/customers?size=10&page=2')
  await settle(8)
  expect(wayOf('customers')).toMatchObject({ address: '/customers?size=10&page=2', before: 10, total: 90 })
  // On the way to the record the address is another one; the list stays as it was.
  await router.push('/customers/cus-001')
  await settle(8)
  expect(wayOf('customers')!.address).toBe('/customers?size=10&page=2')
  forgetWays()
})

test('an empty list names what was searched for and which filters are set, and one press takes both away', async () => {
  const { router, clauses } = await openWith('/customers?status=active&search=zzzz')
  const empty = () => table!.root.querySelector('.ui-empty-state')
  expect(empty()?.textContent).toContain('Nothing matches “zzzz”')
  expect(empty()?.textContent).toContain('Status is active')
  await pressed('.ui-empty-state button')
  expect([empty(), clauses.value, router.currentRoute.value.query]).toEqual([null, [], {}])
  expect(document.activeElement).toBe(table!.root.querySelector('[data-action="filter"]'))
})

test('while it is tried again the old rows go on saying that they are old', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', pageSize: 5 }))
  await settle()
  table.engine.show('error')
  table.root.querySelector<HTMLElement>('[aria-label="Next"]')!.click()
  await settle()
  const notice = () => table!.root.querySelector('.ui-table__stale[role="alert"]')
  const words = notice()!.querySelector('p')!.textContent
  table.engine.show('slow')
  notice()!.querySelector('button')!.click()
  await settle(1)
  expect([notice()?.querySelector('p')?.textContent, notice()?.querySelector('button')?.getAttribute('aria-busy')]).toEqual([words, 'true'])
  table.engine.show('normal')
})

test('with a cursor the rows stay, too, until the next page is there, and Retry goes on to it', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.orders, columns: [{ key: 'number', label: 'Order' }], rowKey: 'id', mode: 'cursor', pageSize: 4 }))
  await settle()
  const press = async (label: string) => { [...table!.root.querySelectorAll('button')].find((button) => button.textContent!.trim() === label)!.click(); await settle() }
  const before = names(table.root)
  table.engine.show('error')
  await press('Next')
  expect([names(table.root), table.root.querySelector('[role="alert"]') !== null]).toEqual([before, true])
  table.engine.show('normal')
  await press('Retry')
  expect([names(table.root).length, names(table.root)[0] === before[0]]).toEqual([4, false])
  await press('Previous')
  expect(names(table.root)).toEqual(before)
})

test('all that match are offered only when it is known how many that are', async () => {
  const filter = ref<object>({ where: { field: 'country', op: 'eq', value: 'DE' } })
  const selected = ref<string[]>([])
  table = mount(SearchTable as Component, () => ({ target: live.customers, filter: filter.value, columns: sortable, rowKey: 'id', pageSize: 5, selectable: true, selectMatching: true, 'selected': selected.value, 'onUpdate:selected': (keys: string[]) => (selected.value = keys) }), { toolbar: () => 'x' })
  await settle()
  selected.value = [...table.root.querySelectorAll<HTMLElement>('.ui-table__row')].map((row) => row.dataset['key']!)
  await nextTick()
  const offer = () => table!.root.querySelector('.ui-selection-bar__more')?.textContent
  expect(offer()).toMatch(/^Select all \d+$/)
  table.engine.show('slow')
  filter.value = {}
  await settle(1)
  expect(offer()).toBeUndefined()
})

test('all that match keep their number while another page is on its way', async () => {
  table = mount(SearchTable as Component, () => ({ target: live.customers, columns: sortable, rowKey: 'id', pageSize: 5, selectable: true, selectMatching: true, allMatching: true }), { toolbar: () => 'x' })
  await settle()
  const words = () => table!.root.querySelector('.ui-selection-bar__words')?.textContent
  expect(words()).toBe('All 90 selected')
  table.engine.show('slow')
  table.root.querySelector<HTMLElement>('[aria-label="Next"]')!.click()
  await settle(1)
  expect(words()).toBe('All 90 selected')
})

test('a ticked row somebody deletes is no longer ticked; one that a filter hides stays so', async () => {
  const selected = ref<string[]>([])
  const { clauses } = await openWith('/customers', { 'selectable': true, 'onUpdate:selected': (keys: string[]) => (selected.value = keys) })
  const boxes = () => [...table!.root.querySelectorAll<HTMLInputElement>('tbody input')]
  boxes()[0]!.click()
  await settle(1)
  boxes()[1]!.click()
  await settle(1)
  const [first, second] = selected.value
  table!.engine.store.remove('customers', first!)
  await settle(8)
  expect(selected.value).toEqual([second!])
  clauses.value = [{ key: 'status', values: ['nobody'] }]
  await settle(8)
  expect(selected.value).toEqual([second!])
})

test('a list behind the cap whose last page is full: the empty one after it shows the end, and that is kept', async () => {
  const all = 15
  const view = table = mount(SearchTable as Component, () => ({ target: live.customers, columns: [{ key: 'name', label: 'Name' }], rowKey: 'id', pageSize: 3, countCap: 10 }))
  const { customers } = view.engine.store.tables
  for (const customer of customers.slice(all)) view.engine.store.remove('customers', customer.id)
  view.pair.value = cappedPair(view)
  await settle(8)
  const button = (label: string) => view.root.querySelector<HTMLButtonElement>(`.ui-pagination button[aria-label="${label}"]`)!
  const range = () => view.root.querySelector('.ui-pagination__range')!.textContent
  for (let page = 1; page <= 5; page++) {
    expect(button('Next').disabled).toBe(false)
    button('Next').click()
    await settle(12)
  }
  expect([range(), button('Next').disabled, view.root.querySelectorAll('.ui-table__row').length]).toEqual(['13–15 of 15', true, 3])
  button('Previous').click()
  await settle(8)
  expect([range(), button('Next').disabled]).toEqual(['10–12 of 15', false])
})

const orders = { target: live.orders, columns: [{ key: 'number', label: 'Order' }], rowKey: 'id' }
const range = () => table!.root.querySelector('.ui-pagination__range')?.textContent
const next = () => (table!.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Next"]') ?? table!.root.querySelectorAll<HTMLButtonElement>('.ui-pagination button')[1])!
const pressable = () => new Promise((resolve) => setTimeout(resolve, 2))

test('a server that stops counting and gives fewer rows to a page than were asked for: no end is made up', async () => {
  const view = table = mount(SearchTable as Component, () => ({ ...orders, pageSize: 400, countCap: 150 }))
  expect(view.engine.store.tables.orders.length).toBeGreaterThan(200)
  view.pair.value = cappedPair(view, 151)
  await settle(12)
  await pressable()
  next().click()
  await settle(12)
  expect([view.root.querySelectorAll('.ui-table__row').length, range(), next().disabled]).toEqual([100, '101–200', false])
})

test('an address with a larger page than the server gives: the rows are those the pager names, and the address says the size there is', async () => {
  let router: Router | undefined
  const ready = ref(false)
  const view = table = mount(defineComponent({ setup() {
    router = useRouter()
    return () => (ready.value ? h(SearchTable as Component, { ...orders, pageSize: 25, syncQuery: true }) : null)
  } }))
  await router!.push('/?page=2&size=150')
  ready.value = true
  await settle(16)
  const all = view.engine.store.tables.orders.length
  const { page, size } = router!.currentRoute.value.query
  expect([range(), page, size]).toEqual([`101–200 of ${all.toLocaleString('en')}`, '2', '100'])
  const shown = names(view.root)
  view.root.querySelector<HTMLButtonElement>('.ui-pagination button[aria-label="Previous"]')!.click()
  await settle(12)
  expect(range()).toStartWith('1–100 of')
  expect(names(view.root).filter((name) => shown.includes(name))).toEqual([])
})

test('while the connection is away the range stays that of the rows still there', async () => {
  const view = table = mount(SearchTable as Component, () => ({ ...orders, pageSize: 5 }))
  await settle()
  await pressable()
  const [before, first] = [range(), names(view.root)]
  view.engine.show('offline')
  await settle()
  next().click()
  await settle()
  expect([range(), names(view.root)]).toEqual([before, first])
  view.engine.show('normal')
  await settle(20)
  await new Promise((resolve) => setTimeout(resolve, 30))
  await settle(20)
  expect(range()).toStartWith('6–10 of')
  expect(names(view.root)).not.toEqual(first)
})

test('by cursor one press leads one page on, also where the server gives fewer rows than were asked for', async () => {
  table = mount(SearchTable as Component, () => ({ ...orders, pageSize: 150, mode: 'cursor' }))
  await settle()
  await pressable()
  const first = names(table.root)
  expect([first.length, range()?.startsWith('1–100')]).toEqual([100, true])
  next().click()
  await settle(12)
  expect([names(table.root).filter((name) => first.includes(name)), range()?.startsWith('101–200')]).toEqual([[], true])
})
