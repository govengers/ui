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

test('a house comes before its orders, and two of its orders are told apart in the row', async () => {
  const { root } = await open('/stock')
  await search(root, 'vestrup')
  expect(found().slice(0, 3)).toEqual(['Vestrup MotionKolding, DK', 'PO-3307Vestrup Motion, 40 AC-65026 Jan', 'PO-3321Vestrup Motion, 40 AC-65028 Jan'])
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
})

test('a request that was answered says so in the bell, and leads to its order', async () => {
  const { engine } = await open('/')
  const news = () => engine.context.rows('notices').find(({ order }) => order === 'PO-3324')!
  expect([news().title, news().route]).toEqual(['Tamara Wiesing asks you to approve PO-3324', '/purchasing?tab=approve&item=PO-3324'])
  engine.store.update('purchases', 'PO-3324', { status: 'ordered' })
  expect([news().title, news().body?.endsWith('It is approved.'), news().route]).toEqual(['Tamara Wiesing asked you to approve PO-3324', true, '/purchasing/PO-3324'])
})
