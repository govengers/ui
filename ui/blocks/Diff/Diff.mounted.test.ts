import '../../../scripts/test/setup'
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { ref } from 'vue'
import { key, mount, settle } from '../../../scripts/test/mount'
import { quoteOf, type DiffBlock, type DiffChange, type DiffRow } from './diff'
import Diff from './Diff.vue'
import DiffFields from './DiffFields.vue'

const clause = (id: string, title: string, text: string): DiffBlock[] => [{ id, title, text: title, heading: true }, { id: `${id}.1`, text, title }]
const before = [...clause('rent', 'Rent', 'The rent is 18,400.00 EUR.'), ...clause('term', 'Term', 'It ends in 2030.'), ...clause('option', 'Option', 'Once by three years.')]
const after = [...clause('rent', 'Rent', 'The rent is 19,136.00 EUR.'), ...clause('term', 'Term', 'It ends in 2032.')]
const lines = (changed: string): string => Array.from({ length: 20 }, (_, at) => (at === 10 ? changed : `row ${at}`)).join('\n')

let width = 1200
const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
const scroll = HTMLElement.prototype.scrollIntoView
const went: string[] = []
beforeEach(() => {
  width = 1200
  went.length = 0
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width })
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) { went.push(this.getAttribute('data-change') ?? '?') }
})
afterEach(() => {
  if (own) Object.defineProperty(HTMLElement.prototype, 'clientWidth', own)
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>)['clientWidth']
  HTMLElement.prototype.scrollIntoView = scroll
})
const press = (root: HTMLElement, name: string): void => root.querySelector<HTMLElement>(`[aria-label="${name}"]`)!.click()
const current = (root: HTMLElement): string | null | undefined => root.querySelector('[data-current]')?.getAttribute('aria-label')

test('next goes from change to change and around the end, and each one it showed counts as seen', async () => {
  const seen = ref<readonly string[]>([])
  const { root } = mount(Diff, () => ({ before, after, seen: seen.value, 'onUpdate:seen': (now: string[]) => { seen.value = now } }))
  await settle()
  expect(root.querySelectorAll('ol button')).toHaveLength(3)
  expect(current(root)).toBeUndefined()
  press(root, 'Next change')
  await settle()
  expect(current(root)).toBe('Rent')
  press(root, 'Previous change')
  await settle()
  expect(current(root)).toBe('Option')
  press(root, 'Next change')
  await settle()
  expect(current(root)).toBe('Rent')
  expect(went).toEqual(['0', '2', '0'])
  expect(seen.value.map((id) => id.split('~')[0])).toEqual(['rent.1', 'option'])
  expect(root.textContent).toContain('2 of 3 seen')
  expect(root.querySelector('[role="status"]')!.textContent).toBe('1 of 3: Rent, Reworded')
})

test('the list says what made way for what, and a press goes there', async () => {
  const { root } = mount(Diff, () => ({ before, after }))
  await settle()
  const [rent, , option] = root.querySelectorAll<HTMLElement>('ol button')
  expect(rent!.querySelector('del')!.textContent).toBe('Removed: 18,400.00')
  expect(rent!.querySelector('ins')!.textContent).toBe('Added: 19,136.00')
  expect(option!.textContent).toContain('Removed')
  option!.click()
  await settle()
  expect(option!.getAttribute('aria-current')).toBe('true')
  expect(current(root)).toBe('Option')
  key(option!, 'ArrowDown')
  await settle()
  expect(document.activeElement).toBe(rent!)
  expect(current(root)).toBe('Rent')
})

test('a removed clause says once on the other side that it is gone', async () => {
  const { root } = mount(Diff, () => ({ before, after }))
  await settle()
  expect(root.querySelectorAll('.ui-diff-line__none')).toHaveLength(1)
  expect(root.querySelector('.ui-diff-line__none')!.textContent).toBe('Not in this version any more')
})

test('the keys work inside, and on the page only when the page is about it', async () => {
  const one = mount(Diff, () => ({ before, after }))
  await settle()
  key(document.body, 'n')
  await settle()
  expect(current(one.root)).toBeUndefined()
  key(one.root.querySelector('ol button')!, 'n')
  await settle()
  expect(current(one.root)).toBe('Rent')
  key(one.root.querySelector('ol button')!, '2')
  await settle()
  expect(one.root.querySelector('[data-split]')).toBeNull()
  one.unmount()

  const page = mount(Diff, () => ({ before, after, pageKeys: true }))
  await settle()
  key(document.body, 'p')
  await settle()
  expect(current(page.root)).toBe('Option')
})

test('a narrow place shows one text, whatever was chosen, with the steps under it and no list', async () => {
  width = 380
  const { root } = mount(Diff, () => ({ before, after, layout: 'split' }))
  await settle()
  expect(root.querySelector('[data-split]')).toBeNull()
  expect(root.querySelector('ol')).toBeNull()
  expect(root.querySelector('[role="radiogroup"], fieldset')).toBeNull()
  expect(root.querySelector('.ui-diff-line__text:has(del)')!.textContent).toBe('The rent is Removed: 18,400.00Added: 19,136.00 EUR.')
  press(root, 'Next change')
  await settle()
  expect(root.querySelector('.ui-diff__bar')!.textContent).toContain('1 of 3, Rent')
})

test('lines have numbers and signs, and what stayed far from a change opens on a press', async () => {
  const asked: DiffRow[] = []
  const { root } = mount(Diff, () => ({ kind: 'lines', before: lines('old value'), after: lines('new value'), commentable: true, onComment: (row: DiffRow) => asked.push(row) }), { under: ({ row }: { row: DiffRow }) => (row.kind === 'changed' ? 'a word on it' : undefined) })
  await settle()
  expect(root.querySelectorAll('.ui-diff-line')).toHaveLength(7)
  const folds = [...root.querySelectorAll<HTMLElement>('.ui-diff__fold')]
  expect(folds.map((fold) => fold.textContent)).toEqual(['7 unchanged lines', '6 unchanged lines'])
  folds[0]!.click()
  await settle()
  expect(root.querySelectorAll('.ui-diff-line')).toHaveLength(14)
  press(root, 'Comment on line 11')
  expect(asked.map(({ beforeLine, afterLine }) => [beforeLine, afterLine])).toEqual([[11, 11]])
  expect(root.textContent!.match(/a word on it/g)).toHaveLength(1)
  expect(root.querySelector('.ui-diff__counts')!.textContent).toBe('+1 −1')
})

test('it says when nothing changed, when there is no text and when it did not load', async () => {
  let retried = 0
  const props = ref<Record<string, unknown>>({ before: 'one', after: 'one' })
  const { root } = mount(Diff, () => ({ onRetry: () => { retried += 1 }, ...props.value }))
  await settle()
  expect(root.textContent).toContain('Both versions have the same text.')
  expect(root.querySelector('[aria-label="Next change"]')).toBeNull()
  props.value = { before: null, after: 'one' }
  await settle()
  expect(root.textContent).toContain('No text to compare')
  props.value = { before: null, after: null, loading: true }
  await settle()
  expect(root.querySelector('section')!.getAttribute('aria-busy')).toBe('true')
  props.value = { before: null, after: null, error: 'The server did not answer.' }
  await settle()
  expect(root.textContent).toContain('The server did not answer.')
  ;[...root.querySelectorAll('button')].find((button) => button.textContent!.includes('Retry'))!.click()
  expect(retried).toBe(1)
})

test('what was seen is what it said: the same clause in another wording has not been seen', async () => {
  const seen = ref<readonly string[]>([])
  const now = ref<readonly DiffBlock[]>(after)
  const { root } = mount(Diff, () => ({ before, after: now.value, seen: seen.value, 'onUpdate:seen': (ids: string[]) => { seen.value = ids } }))
  await settle()
  for (const change of root.querySelectorAll<HTMLElement>('ol button')) {
    change.click()
    await settle(1)
  }
  expect(root.textContent).toContain('3 of 3 seen')
  now.value = [...clause('rent', 'Rent', 'The rent is 25,000.00 EUR.'), ...clause('term', 'Term', 'It ends in 2032.')]
  await settle()
  expect(root.textContent).toContain('2 of 3 seen')
  now.value = after
  await settle()
  expect(root.textContent).toContain('3 of 3 seen')
})

test('a clause that went is one block that can be read, said once, not forty struck words', async () => {
  const { root } = mount(Diff, () => ({ before, after, layout: 'unified' }))
  await settle()
  const [title, text] = root.querySelectorAll('[data-whole]')
  expect([title!.textContent, text!.textContent]).toEqual(['RemovedOption', 'Removed: Once by three years.'])
  expect(root.querySelectorAll('.ui-diff__text del')).toHaveLength(2)
})

test('the change that is looked at can be quoted', async () => {
  let diff: { current: () => DiffChange | undefined; show: (at: number) => void } | undefined
  mount(Diff, () => ({ before, after, ref: (instance: unknown) => { diff = instance as typeof diff } }))
  await settle()
  expect(diff!.current()).toBeUndefined()
  diff!.show(0)
  expect(quoteOf(diff!.current()!)).toBe('Rent\n> − The rent is 18,400.00 EUR.\n> + The rent is 19,136.00 EUR.')
  diff!.show(2)
  expect(quoteOf(diff!.current()!)).toBe('Option\n> − Once by three years.')
})

test('another version starts from the beginning', async () => {
  const now = ref<readonly DiffBlock[]>(after)
  const { root } = mount(Diff, () => ({ before, after: now.value }))
  await settle()
  press(root, 'Next change')
  await settle()
  expect(current(root)).toBe('Rent')
  now.value = [...clause('rent', 'Rent', 'The rent is 18,400.00 EUR.'), ...clause('term', 'Term', 'It ends in 2034.')]
  await settle()
  expect(current(root)).toBeUndefined()
})

test('fields: the changed ones with both values, a long text by its words, the rest behind one line', async () => {
  const note = (gate: number): string => `Unload at gate ${gate}, the ramp at gate 3 is closed until the end of the month.`
  const { root } = mount(DiffFields, () => ({ fields: [
    { key: 'total', label: 'Total', before: '18,400.00', after: '19,136.00', change: '+736.00' },
    { key: 'note', label: 'Note', before: note(4), after: note(6) },
    { key: 'reference', label: 'Reference', before: null, after: 'PO 2026-1187' },
    { key: 'seller', label: 'Seller', before: 'Brandt Packaging', after: 'Brandt Packaging' },
  ] }))
  await settle()
  const rows = (): string[] => [...root.querySelectorAll('[role="row"]')].slice(1).map((row) => row.textContent!)
  expect(rows()).toEqual([
    'TotalRemoved: 18,400.00Added: 19,136.00+736.00',
    'NoteUnload at gate Removed: 4Added: 6, the ramp at gate 3 is closed until the end of the month.',
    'ReferenceemptyAdded: PO 2026-1187',
  ])
  const more = [...root.querySelectorAll('button')].find((button) => button.textContent === '1 field stayed the same')!
  more.click()
  await settle()
  expect(rows()).toHaveLength(4)
  expect(more.getAttribute('aria-expanded')).toBe('true')
})
