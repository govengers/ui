// Pagination mounted: what it says is shown, what a press asks for, the way to a far page, links, and
// what it says while the next page is on its way. What has room is a container query, for the browser.
import { afterEach, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { useRoute, useRouter, type Router } from 'vue-router'
import { mount, type Mounted } from '../../scripts/test/mount'
import { usePopovers } from '../../scripts/test/popover'
import Pagination from './Pagination.vue'

usePopovers()
let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
  jest.useRealTimers()
})

type Props = { -readonly [Name in keyof InstanceType<typeof Pagination>['$props']]: InstanceType<typeof Pagination>['$props'][Name] }
let router: Router
let asked: string[] = []
/** A page that keeps what the pager asks for. */
function pager(props: Props): Props {
  asked = []
  const state = reactive({ ...props }) as Props
  view = mount(defineComponent({
    setup() {
      router = useRouter()
      return () => h(Pagination, {
        ...state,
        'onUpdate:page': (page: number) => { asked.push(`page ${page}`); state.page = page },
        'onUpdate:pageSize': (size: number) => { asked.push(`size ${size}`); state.pageSize = size },
        onNext: () => asked.push('next'),
        onPrevious: () => asked.push('previous'),
      })
    },
  }))
  return state
}
const range = () => view!.root.querySelector('.ui-pagination__range')?.textContent
const named = (label: string) => view!.root.querySelector<HTMLElement>(`[aria-label="${label}"]`)
const current = () => view!.root.querySelector('[aria-current="page"]')?.textContent

test('it says what is shown, in the numbers of the language', () => {
  pager({ page: 51, pageSize: 25, total: 1284, noun: 'customers' })
  expect([range(), current()]).toEqual(['1,251–1,275 of 1,284 customers', '51'])
})

test('one page is a count, and the page size stays only where it changes something', () => {
  const state = pager({ total: 40, pageSize: 50 })
  expect([range(), named('Next'), view!.root.querySelector('select')?.value]).toEqual(['40 in all', null, '50'])
  view!.unmount()
  pager({ ...state, total: 12, pageSize: 25, noun: 'customers' })
  expect([range(), view!.root.querySelector('select')]).toEqual(['12 customers', null])
})

test('nothing in the list, nothing under it', () => {
  pager({ total: 0 })
  expect(view!.root.querySelector('nav')).toBeNull()
})

test('a page past the last, because rows are gone, says nothing false and has a way back', async () => {
  const state = pager({ page: 44, pageSize: 25, total: 1284, noun: 'invoices' })
  state.total = 60
  await nextTick()
  expect([range(), current(), (named('Next') as HTMLButtonElement).disabled]).toEqual(['60 invoices', undefined, true])
  named('Previous')!.click()
  await nextTick()
  expect([asked, range(), current()]).toEqual([['page 3'], '51–60 of 60 invoices', '3'])
})

test('where the numbers have no room the current page opens the way to any other, and the page size', async () => {
  pager({ page: 4, pageSize: 25, total: 5000 })
  const button = named('Page 4 of 200, Go to page')!
  button.click()
  await nextTick()
  const form = document.getElementById(button.getAttribute('aria-controls')!)!.querySelector('form')!
  const select = form.querySelector('select')!
  select.value = '50'
  select.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  expect([asked, button.getAttribute('aria-expanded')]).toEqual([['size 50', 'page 2'], 'false'])
  button.click()
  const field = form.querySelector('input')!
  field.value = '80'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await nextTick()
  expect([asked.at(-1), named('Page 80 of 100, Go to page') !== null]).toEqual(['page 80', true])
})

test('the arrows and the numbers ask for a page and stop at the ends', async () => {
  pager({ total: 60 })
  expect((named('Previous') as HTMLButtonElement).disabled).toBe(true)
  named('Next')!.click()
  await nextTick()
  named('Page 3')!.click()
  await nextTick()
  expect([asked, range(), (named('Next') as HTMLButtonElement).disabled]).toEqual([['page 2', 'page 3'], '51–60 of 60', true])
})

test('another page size keeps the first row that was in sight', async () => {
  pager({ page: 3, pageSize: 25, total: 500 })
  const select = view!.root.querySelector('select')!
  select.value = '100'
  select.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  expect([asked, range()]).toEqual([['size 100', 'page 1'], '1–100 of 500'])
})

test('a far page by its number, and a number that is none says what would be one', async () => {
  pager({ total: 5000 })
  named('Go to page')!.click()
  await nextTick()
  const field = view!.root.querySelector<HTMLInputElement>('input[name="page"]')!
  const send = async (text: string) => {
    field.value = text
    field.dispatchEvent(new Event('input', { bubbles: true }))
    field.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await nextTick()
  }
  for (const wrong of ['', '0', '201', '2.5', 'x']) {
    await send(wrong)
    expect([asked, view!.root.textContent?.includes('A number from 1 to 200')]).toEqual([[], true])
  }
  await send(' 130 ')
  expect([asked, current()]).toEqual([['page 130'], '130'])
})

test('pages with an address are links, with one current page, and ask for nothing', async () => {
  pager({ total: 60, page: 2, to: page => ({ query: { page } }) })
  // To the router all of them are the same page.
  await router.push('/?page=2')
  expect([...view!.root.querySelectorAll('a')].map(link => [link.getAttribute('aria-label'), link.getAttribute('href'), link.getAttribute('aria-current')])).toEqual([
    ['Previous', '/?page=1', 'false'], ['Page 1', '/?page=1', null], ['Page 2', '/?page=2', 'page'], ['Page 3', '/?page=3', null], ['Next', '/?page=3', 'false'],
  ])
})

test('while a page is on its way the range is that of the rows still there, and only a slow one shows on the arrow', async () => {
  const state = pager({ total: 100 })
  jest.useFakeTimers()
  named('Next')!.click()
  state.loading = true
  await nextTick()
  const busy = () => named('Next')!.getAttribute('aria-busy')
  expect([range(), current(), busy()]).toEqual(['1–25 of 100', '2', null])
  // Not shut yet: quick presses go through.
  named('Next')!.click()
  jest.advanceTimersByTime(400)
  await nextTick()
  expect([current(), busy()]).toEqual(['3', 'true'])
  state.loading = false
  await nextTick()
  expect([range(), busy()]).toEqual(['51–75 of 100', null])
})

test('a page that takes long shows on the arrow that asked for it, not on one that was pressed before', async () => {
  const state = pager({ total: 5000 })
  jest.useFakeTimers()
  const busy = () => named('Next')!.getAttribute('aria-busy')
  named('Next')!.click()
  state.loading = true
  await nextTick()
  // Still on its way, and somebody presses a number.
  named('Page 5')!.click()
  await nextTick()
  jest.advanceTimersByTime(400)
  await nextTick()
  expect([current(), busy()]).toEqual(['5', null])
  state.loading = false
  await nextTick()
  // Turned from outside, long after an arrow.
  named('Next')!.click()
  state.loading = true
  await nextTick()
  state.loading = false
  await nextTick()
  state.page = 80
  state.loading = true
  await nextTick()
  jest.advanceTimersByTime(400)
  await nextTick()
  expect([current(), busy()]).toEqual(['80', null])
})

test('a page that did not come leaves the pager with the rows still there, and is asked for again by the next press', async () => {
  const state = pager({ total: 100, page: 2 })
  named('Next')!.click()
  state.loading = true
  await nextTick()
  state.loading = false
  state.error = true
  await nextTick()
  expect([range(), current()]).toEqual(['26–50 of 100', '2'])
  // The one that failed is the next one again.
  named('Next')!.click()
  expect(asked).toEqual(['page 3', 'page 3'])
  state.error = false
  await nextTick()
  expect(range()).toBe('51–75 of 100')
})

test('where the server stopped counting there is no last page: the way on stays open, and any number is one', async () => {
  pager({ total: 1000, capped: true, page: 40, noun: 'invoices' })
  const numbers = () => [...view!.root.querySelectorAll('.ui-pagination__pages .ui-pagination__page')].map(place => place.textContent)
  expect([range(), numbers()]).toEqual(['976–1,000 of 1,000+ invoices', ['1', '', '39', '40', '41', '']])
  named('Next')!.click()
  await nextTick()
  named('Next')!.click()
  await nextTick()
  expect([range(), current(), (named('Next') as HTMLButtonElement).disabled]).toEqual(['1,026–1,050 invoices', '42', false])
})

test('one page size is no choice', () => {
  pager({ total: 132, pageSizes: [25] })
  expect(view!.root.querySelector('select')).toBeNull()
})

test('without a total there is only the way on and back', () => {
  pager({ mode: 'cursor', hasNext: true, label: '25 of many' })
  const [previous, next] = view!.root.querySelectorAll('button')
  next!.click()
  expect([range(), previous!.disabled, asked, view!.root.querySelector('ul')]).toEqual(['25 of many', true, ['next'], null])
})

test('an arrow that leads by an address keeps the focus on the last page', async () => {
  view = mount(defineComponent({ setup() {
    router = useRouter()
    const route = useRoute()
    return () => h(Pagination, { page: Number(route.query['page'] ?? 1), total: 75, to: (page: number) => ({ query: { page } }) })
  } }))
  await router.push({ query: { page: 2 } })
  await nextTick()
  const next = named('Next')!
  next.focus()
  await router.push({ query: { page: 3 } })
  await nextTick()
  expect([named('Next') === next, document.activeElement === next, next.getAttribute('aria-disabled')]).toEqual([true, true, 'true'])
})

test('Go to page in a form of the page around the list sends nothing but the page', async () => {
  const sent: string[] = []
  view = mount(defineComponent({ render: () => h('form', { onSubmit: () => void sent.push('the form of the page') }, h(Pagination, { 'page': 4, 'total': 5000, 'noun': 'invoices', 'onUpdate:page': (page: number) => void sent.push(`page ${page}`) })) }))
  named('Go to page')!.click()
  await nextTick()
  const form = view.root.querySelector<HTMLFormElement>('form form')!
  const field = form.querySelector('input')!
  field.value = '12'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await nextTick()
  expect([sent, view.root.querySelector('nav')!.getAttribute('aria-label')]).toEqual([['page 12'], 'Pagination, invoices'])
})
