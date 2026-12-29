// The frame: what the search finds is told apart by itself and leads to where it stands, and the bell
// counts what the areas count.
import { expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { enter, open, press, read, texts, waits } from '../testing'

const found = (): string[] => texts(document, '[role="dialog"] [role="option"], dialog [role="option"]')
const field = (): HTMLInputElement => document.querySelector<HTMLInputElement>('dialog input, [role="dialog"] input')!
async function search(root: ParentNode, words: string): Promise<void> {
  if (!field()) await press(root.querySelector<HTMLElement>('.search'))
  await enter(field(), words)
  await new Promise((resolve) => setTimeout(resolve, 260))
  await settle(10)
}

/** Something in the menu of whoever is signed in. */
async function choose(root: ParentNode, name: string): Promise<void> {
  await press(root.querySelector<HTMLElement>('.ui-shell-account'))
  await press([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((each) => read(each) === name))
}

test('a house comes before its orders, and two of its orders are told apart in the row', async () => {
  const { root } = await open('/stock')
  await search(root, 'vestrup')
  expect(found().slice(0, 3)).toEqual(['Vestrup MotionKolding, DK', 'PO-3307Vestrup Motion, 40 AC-650due 26 Jan', 'PO-3321Vestrup Motion, 40 AC-650due 28 Jan'])
})

test('of an order that has left the day it left is said, not the one that was promised', async () => {
  const { root } = await open('/stock')
  await search(root, 'so-4111')
  expect(found()[0]).toBe('SO-4111Solvenna Optics, 4 WB-2000, 4 PS-6shipped 5 Jan')
})

test('what is not shown stands in the list that has it, with the words already in it', async () => {
  const { root, router } = await open('/')
  await search(root, 'bench')
  const all = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((row) => /^Show all \d+/.test(read(row)))!
  const count = Number(/\d+/.exec(read(all))![0])
  await press(all)
  await settle(10)
  expect(router.currentRoute.value).toMatchObject({ path: '/production', query: { view: 'list', search: 'bench' } })
  expect(root.querySelectorAll('tbody tr')).toHaveLength(count)
})

test('the bell counts as many requests as purchasing', async () => {
  const { root } = await open('/stock')
  expect(read(root.querySelector('.ui-inbox__count'))).toBe(String(waits(root, 'Purchasing')))
})

test('a place nothing lies in is found by the number on the rack, and the search has its name without its word', async () => {
  const { root } = await open('/')
  expect(root.querySelector('.search')!.getAttribute('aria-label')).toBe('Search')
  await search(root, 'a-06-3')
  expect(found()[0]).toBe('A-06-3Empty')
  // Looked for again later it may hold something: what lay in it is not remembered.
  await press(document.querySelector<HTMLElement>('[role="option"]'))
  await press(root.querySelector<HTMLElement>('.search'))
  expect(found()[0]).toBe('A-06-3Places')
})

test('chosen back and forth on a slow line, the server ends up with the language that is on the screen', async () => {
  const { root, engine } = await open('/', { locale: 'en' })
  const news = (): string => engine.context.rows('notices')[0]!.title
  engine.show('slow')
  await choose(root, 'Deutsch')
  await choose(root, 'English')
  await new Promise((resolve) => setTimeout(resolve, 7_000))
  expect(news()).toStartWith('Vestrup Motion moved')
}, 20_000)

test('the tour begins anew: it asks first where something was entered', async () => {
  const { root, context } = await open('/receiving/PO-3318')
  let started = 0
  context.showAround = () => { started += 1 }
  await enter(root.querySelector<HTMLInputElement>('[name="count-CS-125"]')!, '50')
  await choose(root, 'Show me around')
  expect([started, read(document.querySelector('dialog[open] h2'))]).toEqual([0, 'Begin again from the start?'])
  await press([...document.querySelectorAll<HTMLElement>('dialog[open] button')].find((each) => read(each) === 'Stay here'))
  expect(started).toBe(0)
})

test('what the bell says of a measured lot follows the lot', async () => {
  const { engine } = await open('/')
  const news = () => engine.context.rows('notices').find(({ what }) => what === 'measured')!
  expect(news().body).toContain('wait for their release')
  const bin = engine.store.tables.bins.find(({ lot }) => lot === 'R-88304')!
  engine.store.update('bins', bin.id, { state: 'free' })
  expect(news().body).toBe('Inside the limits. It is released.')
})

test('a request that was answered says so in the bell, and leads to its order', async () => {
  const { engine } = await open('/')
  const news = () => engine.context.rows('notices').find(({ order }) => order === 'PO-3324')!
  expect([news().title, news().route]).toEqual(['Tamara Wiesing asks you to approve PO-3324', '/purchasing?tab=approve&item=PO-3324'])
  engine.store.update('purchases', 'PO-3324', { status: 'ordered' })
  expect([news().title, news().body?.endsWith('It is approved.'), news().route]).toEqual(['Tamara Wiesing asked you to approve PO-3324', true, '/purchasing/PO-3324'])
})

test('in German no figure has the English point, on a phone and after half a metre was cut', async () => {
  const media = globalThis.matchMedia
  globalThis.matchMedia = ((query: string) => ({ ...media(query), matches: query.includes('max-width') })) as typeof media
  try {
    const { root, engine, go } = await open('/sales/SO-4140', { locale: 'de' })
    root.querySelector('form.draft')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(20)
    expect(read(root.querySelector('[data-page]'))).toMatch(/von 45,6 fehlen/)
    const tube = engine.store.tables.bins.find(({ item }) => item === 'TU-6060')!
    engine.store.update('bins', tube.id, { quantity: tube.quantity - 0.5 })
    const said: string[] = []
    for (const path of ['/', '/?part=TU-6060', '/sales/SO-4140', '/production', '/receiving/PO-3312', '/purchasing', '/stock', '/stock?view=places', `/stock?view=places&item=${tube.id}`]) {
      await go(path)
      await settle(8)
      said.push(...[...document.querySelectorAll('[aria-label]')].map((each) => each.getAttribute('aria-label')!), ...texts(document.body, '*').filter((words) => words.length < 200))
    }
    expect(said.some((words) => /\d,5 von/.test(words))).toBe(true)
    // A point between figures parts thousands, and then three follow it.
    expect(said.filter((words) => /\d\.\d{1,2}(?!\d)/.test(words))).toEqual([])
  } finally { globalThis.matchMedia = media }
})
