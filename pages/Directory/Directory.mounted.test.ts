// Directory mounted (D69): what is asked for stands in the address, the tabs count what they show, a sign
// leads to the orders it speaks of, a failure is never an empty list, and a new customer is found at once.
import { expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type Router } from 'vue-router'
import { createFakeEngine } from '../../demo/src/fake/engine'
import { starter } from '../../demo/src/fake/starter'
import { theatre, type TheatrePerson } from '../../demo/src/fake/theatre'
import { key, mount, settle, until, type StarterEngine } from '../../scripts/test/mount'
import { setClock } from '../../ui/now'
import { toasts } from '../../ui/Toast/toast'
import { backTo, forgetWays, wayOf } from '../../ui/way'
import Directory from './Directory.vue'
import { directoryOf, grouped, letterOf, type DirectoryOf } from './directory'

async function open(url = '/customers', { of, engine, show }: { of?: DirectoryOf; engine?: StarterEngine; show?: Parameters<StarterEngine['show']>[0] } = {}) {
  let router: Router | undefined
  const ready = ref(false)
  const view = mount(defineComponent({
    setup() {
      router = useRouter()
      if (of) useI18n({ useScope: 'global', messages: { en: { theatre: { people: { title: 'People', search: 'Search', letters: 'Departments', write: 'Write to {name}' } } } } })
      router.addRoute({ name: 'customers.detail', path: '/customers/:id', component: { render: () => null } })
      return () => (ready.value ? h(Directory, { of }) : null)
    },
  }), undefined, undefined, engine)
  if (show) view.engine.show(show)
  await router!.push(url)
  ready.value = true
  await settle(8)
  const { root } = view
  return {
    ...view, router: router!,
    names: () => [...root.querySelectorAll('.entry__name')].map(name => name.textContent!.trim()),
    tab: (label: string) => [...root.querySelectorAll<HTMLElement>('[role="tab"]')].find(tab => tab.textContent!.includes(label))!,
    field: () => root.querySelector<HTMLInputElement>('input[name="search"]')!,
  }
}
const type = (field: HTMLInputElement, text: string): void => {
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
}
/** jsdom has none. */
globalThis.scrollTo = () => {}
const pause = (milliseconds: number) => new Promise(done => setTimeout(done, milliseconds))

test('a name stands under its letter without its accent, a number under #', () => {
  expect(['Éclair', ' eclair', 'Ökohof', 'ßharp', '3 Raben', '', 'Øst'].map(name => letterOf(name))).toEqual(['E', 'E', 'O', 'S', '#', '#', 'Ø'])
  expect(grouped(['Anna', 'Arne', 'Bo'], letterOf)).toEqual([{ key: 'A', items: ['Anna', 'Arne'] }, { key: 'B', items: ['Bo'] }])
})

test('all of them in the order of the alphabet, each letter once, and a way to every letter', async () => {
  const { root, names, engine } = await open()
  expect(names()).toHaveLength(engine.store.tables.customers.length)
  const letters = [...root.querySelectorAll('.directory__letter')].map(letter => letter.textContent)
  expect(letters).toEqual([...new Set(letters)])
  expect(letters).toEqual([...letters].sort())
  expect([...root.querySelectorAll('[role="toolbar"] button')].map(button => button.textContent)).toEqual(letters)
  expect([...root.querySelectorAll('[role="toolbar"] button')].filter(button => (button as HTMLElement).tabIndex === 0)).toHaveLength(1)
})

test('a tab shows as many as it counts, stands in the address, and Back undoes it', async () => {
  const { root, names, tab, router } = await open()
  const everybody = names().length
  for (const [label, value] of [['On hold', 'onHold'], ['Churned', 'churned'], ['Active', 'active']] as const) {
    tab(label).click()
    await settle(8)
    expect(router.currentRoute.value.query['tab']).toBe(value)
    expect(tab(label).textContent).toContain(String(names().length))
    expect(names().length).toBeLessThan(everybody)
    // What every card has in common is the tab's to say.
    // What they owe is not, whatever their status is: also of somebody on hold it is said, and the sign leads to it.
    if (value === 'onHold') expect(root.querySelectorAll('a.entry__sign').length).toBeGreaterThan(0)
    if (value !== 'active') expect([...root.querySelectorAll('.entry__sign')].filter(sign => sign.textContent!.includes(label))).toEqual([])
  }
  await router.push('/customers')
  await settle(8)
  expect(names()).toHaveLength(everybody)
})

test('whoever opens a customer finds the way back to the tab and the search they came from, and the next one of these', async () => {
  forgetWays()
  const { names, router } = await open('/customers?tab=onHold')
  const way = wayOf('customers')!
  expect([way.ids.length, way.before, way.total]).toEqual([names().length, 0, names().length])
  await router.push({ name: 'customers.detail', params: { id: way.ids[1]! } })
  await settle(8)
  expect(backTo('customers', '/customers', way.ids[1])).toBe('/customers?tab=onHold')
})

test('a late payment is a word and leads to the open orders of that customer: not all of them need be late', async () => {
  const { root, engine } = await open()
  const signs = [...root.querySelectorAll<HTMLAnchorElement>('a.entry__sign')]
  expect(signs.length).toBeGreaterThan(0)
  for (const sign of signs) {
    const query = new URL(sign.href, 'http://x').searchParams
    expect(query.get('tab')).toBe('open')
    const customer = engine.context.shown('customers', query.get('customerId')!)
    expect(customer.late).toBe(true)
    expect(sign.textContent!.trim()).toBe(customer.status === 'onHold' ? 'On hold, late' : 'Payment late')
  }
})

test('the search follows the typing; with one left, Enter opens it', async () => {
  const { root, names, field, router } = await open()
  type(field(), 'kran')
  await pause(230)
  await settle(8)
  expect(router.currentRoute.value.query['search']).toBe('kran')
  expect(names()).toEqual(['Hotel Kranichhof'])
  expect(root.querySelector('.directory__opens')!.textContent).toContain('opens Hotel Kranichhof')
  key(field(), 'Enter')
  await settle(4)
  expect(router.currentRoute.value.name).toBe('customers.detail')
})

test('Enter right after the last letter waits for the answer, and opens nothing when there are two', async () => {
  const { field, router } = await open()
  type(field(), 'hotel kranichhof')
  key(field(), 'Enter')
  await settle(10)
  expect(router.currentRoute.value.name).toBe('customers.detail')
  const two = await open()
  type(two.field(), 'hotel')
  key(two.field(), 'Enter')
  await settle(10)
  expect(two.names().length).toBeGreaterThan(1)
  expect(two.router.currentRoute.value.path).toBe('/customers')
})

test('a link asks for those who carry a tag, as the page of a customer has it: only they are there, and a cross brings everybody back', async () => {
  const { root, names, engine, router } = await open('/customers?tags=priority')
  const tagged = engine.store.tables.customers.filter(({ tags }) => tags.includes('priority'))
  expect(tagged.length).toBeGreaterThan(0)
  expect(names()).toHaveLength(tagged.length)
  const chip = root.querySelector('.directory__period')!
  expect(chip.textContent).toContain('priority')
  chip.querySelector('button')!.click()
  await settle(8)
  expect(router.currentRoute.value.query).toEqual({})
  expect(names()).toHaveLength(engine.store.tables.customers.length)
})

test('a link asks for those of a period: the cards and the tabs count them, and a cross brings everybody back', async () => {
  const { root, names, tab, router, engine } = await open('/customers?createdAt=thisMonth')
  const first = new Date()
  first.setDate(1)
  first.setHours(0, 0, 0, 0)
  const { customers } = engine.store.tables
  // On the first of a month nobody would have come yet.
  engine.store.update('customers', customers[0]!.id, { createdAt: new Date().toISOString() })
  await settle(8)
  const fresh = customers.filter(customer => new Date(customer.createdAt) >= first)
  expect(fresh.length).toBeGreaterThan(0)
  expect(fresh.length).toBeLessThan(customers.length)
  expect(names().sort()).toEqual(fresh.map(({ name }) => name).sort())
  expect(tab('All').textContent).toEndWith(String(fresh.length))
  const chip = root.querySelector('.directory__period')!
  expect(chip.textContent).toBe('New: this month')
  chip.querySelector('button')!.click()
  await settle(8)
  expect(router.currentRoute.value.fullPath).toBe('/customers')
  expect(names()).toHaveLength(customers.length)
  expect((document.activeElement as HTMLInputElement).name).toBe('search')
})

test('nothing found says what was looked for and clears it; nobody there offers the first one, with nothing to search', async () => {
  const nothing = await open('/customers?search=zzz')
  expect(nothing.root.querySelector('.ui-empty-state')!.textContent).toContain('zzz')
  ;[...nothing.root.querySelectorAll<HTMLButtonElement>('.ui-empty-state button')].at(-1)!.click()
  await settle(8)
  expect(nothing.names().length).toBeGreaterThan(80)
  expect(nothing.field().value).toBe('')

  const nobody = await open('/customers', { show: 'empty' })
  expect(nobody.root.querySelector('.ui-empty-state')!.textContent).toContain('No customers yet')
  expect(nobody.root.querySelector('input[name="search"], [role="tab"]')).toBeNull()
  expect([...nobody.root.querySelectorAll('[data-action="createCustomer"]')].filter(button => !button.closest('dialog'))).toHaveLength(1)
})

test('a failed read says so and offers to try again; it is never an empty list', async () => {
  const { root, engine, names } = await open('/customers', { show: 'error' })
  expect(root.querySelector('.ui-empty-state')!.textContent).toContain('The customers did not load')
  expect(root.textContent).not.toContain('No customers yet')
  engine.show('normal')
  ;[...root.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent!.trim() === 'Retry')!.click()
  await settle(8)
  expect(names().length).toBeGreaterThan(80)
})

test('while it is tried again, the rows of the search before still say that they are old', async () => {
  const { root, engine, router } = await open()
  engine.show('error')
  await router.push('/customers?search=zelt')
  await settle(10)
  const notice = () => root.querySelector('.ui-banner__fold:not([inert])')
  const again = () => [...root.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent!.includes('Retry'))!
  expect(notice()).not.toBeNull()
  engine.show('loading')
  again().click()
  await settle(4)
  expect(notice()).not.toBeNull()
  expect(again().getAttribute('aria-busy')).toBe('true')
})

test('a list that was read and then refused: the notice stands until new rows came', async () => {
  const { root, engine } = await open()
  const notice = () => root.querySelector('.ui-banner__fold:not([inert])')
  engine.show('error')
  engine.store.insert('customers', { ...engine.store.tables.customers[0]!, id: 'cus-new', name: 'Zeltplatz' })
  await settle(8)
  expect(notice()).not.toBeNull()
  engine.show('normal')
  ;[...root.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent!.includes('Retry'))!.click()
  await nextTick()
  await nextTick()
  expect(notice()).not.toBeNull()
  await settle(8)
  expect(notice()).toBeNull()
})

test('more than a hundred come in pages, and the page stands in the address', async () => {
  const view = await open()
  const [first] = view.engine.store.tables.customers
  for (let n = 0; n < 25; n++) view.engine.store.insert('customers', { ...first!, id: `cus-x${n}`, name: `Zeltplatz ${n}` })
  await settle(10)
  expect(view.names()).toHaveLength(100)
  await view.router.push('/customers?page=2')
  await settle(8)
  expect(view.names()).toHaveLength(view.engine.store.tables.customers.length - 100)
  expect(view.names().at(-1)).toStartWith('Zeltplatz')
})

test('a page past the last one is the last one, and never a directory without anybody', async () => {
  const { root, names, router, engine } = await open('/customers?page=7')
  expect(names()).toHaveLength(engine.store.tables.customers.length)
  expect(router.currentRoute.value.fullPath).toBe('/customers')
  expect(root.textContent).not.toContain('No customers yet')
})

test('a search that is taken back keeps its field while the answer is on its way: nobody is told that there are no customers', async () => {
  const { root, field, engine, names } = await open('/customers?search=quince')
  const input = field()
  input.focus()
  engine.show('loading')
  type(input, '')
  await pause(230)
  await settle(8)
  expect(root.textContent).not.toContain('No customers yet')
  expect(document.activeElement).toBe(input)
  expect(root.querySelector('.ui-empty-state')!.textContent).toContain('quince')
  expect(names()).toEqual([])
})

test('the letter says whose mailbox it is, not whom one asks for there', async () => {
  const { root, engine } = await open('/customers?search=mirabelle')
  const customer = engine.store.tables.customers.find(({ name }) => name === 'Boulangerie Mirabelle')!
  expect(root.querySelector('.entry__write')!.getAttribute('aria-label')).toBe(`Write to Boulangerie Mirabelle, ${customer.email}`)
})

test('in the tab of those on hold a late payment is said, with the way to it', async () => {
  const { root, names, engine } = await open('/customers?tab=onHold')
  const late = engine.store.tables.customers.filter(({ id, status }) => status === 'onHold' && engine.context.shown('customers', id).late)
  expect(late.length).toBeGreaterThan(0)
  expect(names().length).toBeGreaterThanOrEqual(late.length)
  expect(root.querySelectorAll('a.entry__sign')).toHaveLength(late.length)
})

test('Enter for a word of an input method opens nobody, and neither does an answer that comes after the field was left', async () => {
  const { root, field, router } = await open('/customers?search=kranichhof')
  field().focus()
  key(field(), 'Enter', { isComposing: true })
  await settle(4)
  expect(router.currentRoute.value.path).toBe('/customers')
  type(field(), 'boulangerie mirabelle')
  key(field(), 'Enter')
  root.querySelector<HTMLElement>('[role="tab"]')!.focus()
  await settle(10)
  expect(router.currentRoute.value.path).toBe('/customers')
})

/** Fills in the dialog and sends it. */
async function add(root: HTMLElement, customer: Record<'name' | 'city' | 'email', string>): Promise<void> {
  root.querySelector<HTMLElement>('[data-action="createCustomer"]')!.click()
  await settle(4)
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')!
  for (const [name, value] of Object.entries(customer)) type(dialog.querySelector<HTMLInputElement>(`input[name="${name}"]`)!, value)
  const country = dialog.querySelector<HTMLSelectElement>('select[name="country"]')!
  country.value = 'DE'
  country.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  dialog.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(12)
}

test('a new customer on another page is told of, with the way to it', async () => {
  toasts.length = 0
  const { root, engine, router, names } = await open()
  const [first] = engine.store.tables.customers
  for (let n = 0; n < 25; n++) engine.store.insert('customers', { ...first!, id: `cus-x${n}`, name: `Aalhof ${n}` })
  await settle(10)
  await add(root, { name: 'Zürich Kaffee', city: 'Zürich', email: 'hallo@kaffee.example' })
  await pause(1300)
  expect(names()).not.toContain('Zürich Kaffee')
  const told = toasts.at(-1)!
  expect(told.message).toBe('Zürich Kaffee is a customer now')
  told.action!.run()
  await settle(4)
  expect(router.currentRoute.value.name).toBe('customers.detail')
})

test('a new customer: to its card, with the focus on its name', async () => {
  const { root } = await open()
  await add(root, { name: 'Obstgarten Lindau', city: 'Lindau', email: 'hallo@obstgarten.example' })
  expect(document.querySelector('dialog[open]')).toBeNull()
  expect(document.activeElement!.textContent).toContain('Obstgarten Lindau')
  expect(document.activeElement!.closest('[data-fresh]')).not.toBeNull()
})

test('a new customer whom the search hides: the search stays, and a toast leads there', async () => {
  toasts.length = 0
  const { root, router, names } = await open('/customers?tab=active&search=kran')
  const before = names()
  await add(root, { name: 'Obstgarten Lindau', city: 'Lindau', email: 'hallo@obstgarten.example' })
  await until(() => toasts.length > 0)
  expect(router.currentRoute.value.query).toEqual({ tab: 'active', search: 'kran' })
  expect(names()).toEqual(before)
  expect(toasts.at(-1)!.message).toBe('Obstgarten Lindau is a customer now')
})

/** A server that gives no more than so many to a page. */
const giving = (maximum: number): StarterEngine => createFakeEngine({ ...starter, tables: { ...starter.tables, customers: { ...starter.tables.customers!, maximum } } }, { latency: 0 })

test('where the server gives fewer to a page than were asked for, everybody can still be reached', async () => {
  const { root, names, router, engine } = await open('/customers', { engine: giving(50) })
  const all = engine.store.tables.customers.length
  expect(names()).toHaveLength(50)
  const next = root.querySelector<HTMLButtonElement>('.ui-pagination [aria-label="Next"]')!
  next.focus()
  next.click()
  await settle(10)
  expect(router.currentRoute.value.query['page']).toBe('2')
  expect(names()).toHaveLength(all - 50)
  // One reads on at the first of them, not at the pager under them.
  expect(document.activeElement).toBe(root.querySelector('.directory__letter'))
  expect(wayOf('customers')).toMatchObject({ before: 50, size: 50, total: all })
})

test('the last one of a page is not the only one: Enter opens nobody', async () => {
  const { root, router, engine, names } = await open('/customers', { engine: giving(2) })
  const [first] = engine.store.tables.customers
  for (let n = 0; n < 3; n++) engine.store.insert('customers', { ...first!, id: `cus-x${n}`, name: `Zeltplatz ${n}` })
  await router.push('/customers?search=Zeltplatz&page=2')
  await settle(10)
  expect(names()).toHaveLength(1)
  expect(root.querySelector('.directory__opens')).toBeNull()
  key(root.querySelector('input[name="search"]')!, 'Enter')
  await settle(6)
  expect(router.currentRoute.value.path).toBe('/customers')
})

test('the customers of the tab before say what they are until those of this one are there', async () => {
  const { root, engine, tab, names } = await open('/customers?tab=churned')
  const signs = () => [...root.querySelectorAll('.entry__sign')].filter(sign => sign.textContent!.includes('Churned')).length
  // In their own tab all of them have left, and nobody has to be told.
  expect(signs()).toBe(0)
  engine.show('loading')
  tab('Active').click()
  await settle(6)
  expect(signs()).toBe(names().length)
})

test('somebody without the keys for it leaves the accents out', async () => {
  const { names, field, engine } = await open()
  const [first] = engine.store.tables.customers
  engine.store.insert('customers', { ...first!, id: 'cus-x1', name: 'Atelier Lumière du Nord', city: 'Weißenburg' })
  for (const text of ['lumiere', 'Lumière', 'weissenb']) {
    type(field(), text)
    await pause(230)
    await settle(8)
    expect([text, names()]).toEqual([text, expect.arrayContaining(['Atelier Lumière du Nord'])])
  }
})

test('a search says how many it found, also when there is nobody', async () => {
  const { root, field, names } = await open()
  const said = () => [...root.querySelectorAll('.directory__tools [role="status"]')].map(status => status.textContent!.trim()).filter(Boolean)
  expect(said()).toEqual([])
  const search = async (text: string) => { type(field(), text); await pause(230); await settle(8) }
  await search('ho')
  expect(names().length).toBeGreaterThan(1)
  expect(said()).toEqual([`${names().length} results`])
  await search('quince')
  expect(said()).toEqual(['No results'])
  await search('kranichhof')
  // One is said by the line that is there to be seen.
  expect(said()).toHaveLength(1)
  expect(said()[0]).toContain('Hotel Kranichhof')
})

test('a period of the calendar goes on with the day', async () => {
  const engine = createFakeEngine(starter, { latency: 0 })
  const [first] = engine.store.tables.customers
  const day = 86_400_000
  const noon = new Date(new Date().setHours(12, 0, 0, 0)).getTime()
  engine.store.insert('customers', { ...first!, id: 'cus-x1', name: 'Aalhof', createdAt: new Date(noon).toISOString() })
  engine.store.insert('customers', { ...first!, id: 'cus-x2', name: 'Birkenhof', createdAt: new Date(noon + day).toISOString() })
  setClock(() => noon)
  try {
    const page = await open('/customers?createdAt=today', { engine })
    expect(page.names()).toContain('Aalhof')
    expect(page.names()).not.toContain('Birkenhof')
    setClock(() => noon + day)
    document.dispatchEvent(new Event('visibilitychange'))
    await settle(8)
    expect(page.names()).toContain('Birkenhof')
    expect(page.names()).not.toContain('Aalhof')
  } finally { setClock() }
})

test('a new customer is told of by what the call answered, also when nothing can be read any more', async () => {
  toasts.length = 0
  const { root, engine } = await open('/customers?search=kran')
  await add(root, { name: 'Obstgarten Lindau', city: 'Lindau', email: 'hallo@obstgarten.example' })
  engine.show('offline')
  await until(() => toasts.length > 0)
  expect(toasts.at(-1)!.message).toBe('Obstgarten Lindau is a customer now')
})

test('a picture that did not come leaves its place to the initials until there is another one', async () => {
  const { root, engine } = await open()
  const customer = engine.store.tables.customers.find(({ picture }) => picture)!
  const card = () => root.querySelector(`[data-id="${customer.id}"] .entry__picture`)!
  card().querySelector('img')!.dispatchEvent(new Event('error'))
  await settle(2)
  expect(card().querySelector('img')).toBeNull()
  engine.store.update('customers', customer.id, { picture: '/places/another.webp' })
  await settle(8)
  expect(card().querySelector('img')!.getAttribute('src')).toBe('/places/another.webp')
})

test('until the customers of another tab are there, the ones on screen keep what is to be known about them', async () => {
  const { root, engine } = await open()
  const held = () => [...root.querySelectorAll('.entry__sign')].filter(sign => sign.textContent!.includes('On hold')).length
  const before = held()
  expect(before).toBeGreaterThan(0)
  engine.show('loading')
  ;[...root.querySelectorAll<HTMLElement>('[role="tab"]')].find(tab => tab.textContent!.includes('On hold'))!.click()
  await settle(6)
  expect(held()).toBe(before)
})

test('any list with a definition of its own: words stand as heads, a person has no second name on the card', async () => {
  const people = directoryOf({
    page: 'theatre.people', list: theatre.live.people, sort: ['department', 'name'], shape: 'face',
    groupOf: (person: TheatrePerson) => person.department,
    entry: (person: TheatrePerson) => ({ name: person.name, to: `/people/${person.id}`, line: person.job, email: person.email }),
  })
  const engine = createFakeEngine(theatre, { latency: 0 })
  const { root, names } = await open('/people', { of: people, engine: engine as unknown as StarterEngine })
  const heads = [...root.querySelectorAll('.directory__head')].map(head => head.textContent)
  expect(heads).toEqual([...new Set(engine.store.tables.people.map(({ department }) => department))].sort())
  expect(names()).toHaveLength(engine.store.tables.people.length)
  expect(root.querySelector('.directory__letter, .entry__person, [role="tab"], [data-action="createCustomer"]')).toBeNull()
})
