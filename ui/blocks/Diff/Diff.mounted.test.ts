import '../../../scripts/test/setup'
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { key, mount, settle } from '../../../scripts/test/mount'
import { quoteOf, type DiffBlock, type DiffChange, type DiffRow } from './diff'
import Diff from './Diff.vue'
import DiffFields, { type DiffField } from './DiffFields.vue'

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
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement, to?: boolean | ScrollIntoViewOptions) { went.push(`${this.getAttribute('data-change') ?? '?'}${typeof to === 'object' && to.block === 'center' ? '' : ' at an edge'}`) }
})
afterEach(() => {
  if (own) Object.defineProperty(HTMLElement.prototype, 'clientWidth', own)
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>)['clientWidth']
  HTMLElement.prototype.scrollIntoView = scroll
})
/** Long enough for a change to count as looked at, with it in sight: nothing is laid out here. */
async function looked(there = (): Element | null => document.querySelector('[data-change][data-current]')): Promise<void> {
  const under = document.elementFromPoint
  document.elementFromPoint = there
  await new Promise((resolve) => setTimeout(resolve, 620))
  document.elementFromPoint = under
  await settle()
}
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
  // "1 of 3" says it: not once more.
  expect(root.textContent).not.toContain('seen')
  await looked()
  expect(root.textContent).not.toContain('seen')
  press(root, 'Previous change')
  await settle()
  expect(current(root)).toBe('Option')
  await looked()
  press(root, 'Next change')
  await settle()
  expect(current(root)).toBe('Rent')
  expect(went).toEqual(['0', '2', '0'])
  expect(seen.value.map((id) => id.split('~')[0])).toEqual(['rent.1', 'option'])
  expect(root.textContent).toContain('2 of 3 seen')
  expect(root.querySelector('[role="status"]')!.textContent).toBe('1 of 3: Rent, Reworded')
})

test('who has scrolled past a change has not seen it, until it is back before the eyes', async () => {
  const seen = ref<readonly string[]>([])
  const { root } = mount(Diff, () => ({ before, after, seen: seen.value, 'onUpdate:seen': (now: string[]) => { seen.value = now } }))
  await settle()
  press(root, 'Next change')
  await looked(() => root.querySelector('.ui-diff__rows'))
  expect(seen.value).toEqual([])
  await looked()
  expect(seen.value).toHaveLength(1)
})

test('who only passes a change has not seen it, and comes to it first the next time', async () => {
  const seen = ref<readonly string[]>([])
  let diff: { show: () => void } | undefined
  const { root } = mount(Diff, () => ({ before, after, seen: seen.value, 'onUpdate:seen': (now: string[]) => { seen.value = now }, ref: (instance: unknown) => { diff = instance as typeof diff } }))
  await settle()
  diff!.show()
  await looked()
  for (const _ of ['Term', 'Option']) { press(root, 'Next change'); await settle() }
  await looked()
  expect(seen.value.map((id) => id.split('~')[0])).toEqual(['rent.1', 'option'])
  const again = mount(Diff, () => ({ before, after, seen: seen.value, ref: (instance: unknown) => { diff = instance as typeof diff } }))
  await settle()
  diff!.show()
  await settle()
  expect(current(again.root)).toBe('Term')
})

test('of the change that is looked at it says whether it can be read there', async () => {
  let diff: { show: () => void; readable: () => boolean } | undefined
  const { root } = mount(Diff, () => ({ before, after, ref: (instance: unknown) => { diff = instance as typeof diff } }))
  await settle()
  expect(diff!.readable()).toBe(false)
  diff!.show()
  await settle()
  const under = document.elementFromPoint
  try {
    document.elementFromPoint = () => root.querySelector('[data-change="0"] *')
    expect(diff!.readable()).toBe(true)
    document.elementFromPoint = () => root.querySelector('.ui-diff__head')
    expect(diff!.readable()).toBe(false)
  } finally { document.elementFromPoint = under }
})

test('the part that is looked at is a model: set from outside it leads there, and other versions begin without one', async () => {
  const part = ref<string | undefined>('option')
  const older = ref<typeof before>(before)
  const { root } = mount(Diff, () => ({ before: older.value, after, part: part.value, 'onUpdate:part': (now: string | undefined) => { part.value = now } }))
  await settle()
  expect(current(root)).toBe('Option')
  press(root, 'Next change')
  await settle()
  expect([current(root), part.value]).toEqual(['Rent', 'rent.1'])
  part.value = 'option'
  await settle()
  expect(current(root)).toBe('Option')
  older.value = after
  await settle()
  expect(part.value).toBeUndefined()
})

test('the one that is looked at has its ground, the others their tick', async () => {
  const { root } = mount(Diff, () => ({ before, after }))
  await settle()
  const ticks = (): boolean[] => [...root.querySelectorAll('ol li')].map((line) => line.querySelector('.ui-diff-list__seen') !== null)
  press(root, 'Next change')
  await settle()
  expect(ticks()).toEqual([false, false, false])
  await looked()
  expect(ticks()).toEqual([false, false, false])
  press(root, 'Next change')
  await settle()
  expect(ticks()).toEqual([true, false, false])
})

test('a change that can be read where it is does not move the page, one under a bar comes out', async () => {
  const { root } = mount(Diff, () => ({ before, after }))
  await settle()
  const under = document.elementFromPoint
  let bar: Element | null = null
  document.elementFromPoint = () => bar ?? root.querySelector('[data-change="0"] *')
  try {
    press(root, 'Next change')
    await settle()
    expect(current(root)).toBe('Rent')
    expect(went).toEqual([])
    press(root, 'Next change')
    await settle()
    expect(went).toEqual(['1'])
    bar = root.querySelector('.ui-diff__head') ?? document.body
    press(root, 'Previous change')
    await settle()
    expect(went).toEqual(['1', '0'])
  } finally { document.elementFromPoint = under }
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
  expect([...root.querySelectorAll('.ui-diff__bar .ui-diff-steps__line')].map((line) => line.textContent!.trim())).toEqual(['Rent 1 of 3', 'Removed: 18,400.00Added: 19,136.00'])
})

test('where no list stands beside a text the steps stay at its lower edge, once; those of lines stay in the head', async () => {
  width = 800
  const { root } = mount(Diff, () => ({ before, after }))
  await settle()
  expect(root.querySelector('ol')).toBeNull()
  expect(root.querySelector('.ui-diff__bar')!.textContent).toContain('3 changes')
  expect(root.querySelectorAll('.ui-diff-steps')).toHaveLength(1)
  expect(root.querySelectorAll('.ui-diff-line[data-split]').length).toBeGreaterThan(0)
  const code = mount(Diff, () => ({ before: lines('old'), after: lines('new'), kind: 'lines' as const }))
  await settle()
  expect(code.root.querySelector('.ui-diff__bar')).toBeNull()
  expect(code.root.querySelector('.ui-diff__head .ui-diff-steps')).toBeTruthy()
})

test('what stands over the sides in place of the labels stays when nothing changed, and knows a narrow place', async () => {
  const same = ref(false)
  const { root } = mount(defineComponent(() => () => h(Diff, { before, after: same.value ? before : after, paper: true }, { beforeLabel: ({ narrow }: { narrow: boolean }) => h('button', narrow ? 'V3' : 'Version 3, signed'), afterLabel: () => h('button', 'V4') })))
  await settle()
  const labels = (): string[] => [...root.querySelectorAll('.ui-diff__labels button')].map((each) => each.textContent!)
  expect(labels()).toEqual(['Version 3, signed', 'V4'])
  expect(root.querySelector('.ui-diff')!.hasAttribute('data-paper')).toBe(true)
  // They stay in sight, and the focus in them does not move the page.
  expect(root.querySelector('.ui-diff__labels')!.hasAttribute('data-sticks')).toBe(true)
  same.value = true
  await settle()
  expect(root.textContent).toContain('Nothing changed')
  expect(labels()).toEqual(['Version 3, signed', 'V4'])
  width = 390
  const phone = mount(Diff, () => ({ before, after }), { beforeLabel: ({ narrow }: { narrow: boolean }) => (narrow ? 'V3' : 'long') })
  await settle()
  expect(phone.root.querySelector('.ui-diff__head')).toBeNull()
  expect(phone.root.querySelector('.ui-diff__labels')!.textContent).toContain('V3')
})

test('one change alone is shown and seen by its one button', async () => {
  width = 380
  const seen = ref<readonly string[]>([])
  const { root } = mount(Diff, () => ({ before: 'Pay in 30 days.', after: 'Pay in 14 days.', seen: seen.value, 'onUpdate:seen': (ids: string[]) => { seen.value = ids } }))
  await settle()
  expect(root.querySelectorAll('.ui-diff__bar button')).toHaveLength(1)
  press(root, 'Show the change')
  await looked()
  expect(seen.value).toHaveLength(1)
  expect(root.querySelector('.ui-diff__labels')!.textContent).toBe('BeforeAfter')
})

test('N in the list takes its focus along, so that the arrows go on from there', async () => {
  const { root } = mount(Diff, () => ({ before, after }))
  await settle()
  const [rent, term, option] = root.querySelectorAll<HTMLElement>('ol button')
  rent!.focus()
  rent!.click()
  await settle()
  key(rent!, 'n')
  await settle()
  expect(document.activeElement).toBe(term!)
  key(term!, 'ArrowDown')
  await settle()
  expect([document.activeElement, current(root)]).toEqual([option!, 'Option'])
})

test('lines have numbers and signs, and what stayed far from a change opens on a press', async () => {
  const asked: DiffRow[] = []
  const { root } = mount(Diff, () => ({ kind: 'lines', before: lines('old value'), after: lines('new value'), commentable: true, onComment: (row: DiffRow) => asked.push(row) }), { under: ({ row }: { row: DiffRow }) => (row.kind === 'changed' ? 'a word on it' : undefined) })
  await settle()
  expect(root.querySelectorAll('.ui-diff-line')).toHaveLength(7)
  const folds = [...root.querySelectorAll<HTMLElement>('.ui-diff__fold')]
  expect(folds.map((fold) => fold.textContent)).toEqual(['7 unchanged lines', '6 unchanged lines'])
  folds[0]!.focus()
  folds[0]!.click()
  await settle()
  expect(root.querySelectorAll('.ui-diff-line')).toHaveLength(14)
  // The button stays where it was, with the focus on it, and closes again.
  expect([document.activeElement, folds[0]!.isConnected, folds[0]!.getAttribute('aria-expanded'), folds[0]!.textContent]).toEqual([folds[0]!, true, 'true', 'Hide what stayed the same'])
  folds[0]!.click()
  await settle()
  expect(root.querySelectorAll('.ui-diff-line')).toHaveLength(7)
  press(root, 'Comment on line 11')
  expect(asked.map(({ beforeLine, afterLine }) => [beforeLine, afterLine])).toEqual([[11, 11]])
  expect(root.textContent!.match(/a word on it/g)).toHaveLength(1)
  expect(root.querySelector('.ui-diff__counts')!.textContent).toBe('+1 −1')
})

test('the field that opens under a row comes into sight with all that stands around it', async () => {
  const open = ref(false)
  const view = mount(Diff, () => ({ kind: 'lines', before: lines('old value'), after: lines('new value'), commentable: true, onComment: () => { open.value = true; void nextTick(() => view.root.querySelector('textarea')!.focus()) } }), {
    under: ({ row }: { row: DiffRow }) => (open.value && row.kind === 'changed' ? h('form', { 'data-change': 'the form' }, [h('textarea'), h('button', 'Comment')]) : undefined),
  })
  await settle()
  view.root.querySelector<HTMLElement>('.ui-diff-line[data-kind="changed"] .ui-diff-line__comment')!.click()
  await settle()
  expect(went).toEqual(['the form at an edge'])
})

test('one of several files under each other leaves its tools to the page, wide and narrow', async () => {
  for (const size of [1200, 320]) {
    width = size
    const { root, unmount } = mount(Diff, () => ({ before: lines('old'), after: lines('new'), kind: 'lines', title: 'a.ts', layout: 'unified', tools: false }))
    await settle()
    expect(root.querySelector('h3')?.textContent).toBe('a.ts')
    expect(root.querySelector('.ui-diff__counts')?.textContent?.replace(/\s+/g, ' ')).toBe('+1 −1')
    expect(root.querySelectorAll('.ui-diff__head button, .ui-diff__head input, .ui-diff__bar')).toHaveLength(0)
    unmount()
  }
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

test('a comparison that failed takes nobody to a change, by key or by call', async () => {
  const seen = ref<readonly string[]>([])
  const error = ref<string>()
  let diff: { current: () => DiffChange | undefined; show: (at: number) => void; unseen: () => DiffChange[] } | undefined
  const { root } = mount(Diff, () => ({ before, after, error: error.value, pageKeys: true, seen: seen.value, 'onUpdate:seen': (ids: string[]) => { seen.value = ids }, ref: (instance: unknown) => { diff = instance as typeof diff } }))
  await settle()
  key(document.body, 'n')
  await looked()
  expect(diff!.unseen().map(({ title }) => title)).toEqual(['Term', 'Option'])
  error.value = 'The server did not answer.'
  await settle()
  key(document.body, 'n')
  diff!.show(2)
  await settle()
  expect(seen.value).toHaveLength(1)
  expect(diff!.current()).toBeUndefined()
  expect(root.querySelector('[role="status"].ui-visually-hidden')!.textContent).toBe('')
})

test('what was seen is what it said: the same clause in another wording has not been seen', async () => {
  const seen = ref<readonly string[]>([])
  const now = ref<readonly DiffBlock[]>(after)
  const { root } = mount(Diff, () => ({ before, after: now.value, seen: seen.value, 'onUpdate:seen': (ids: string[]) => { seen.value = ids } }))
  await settle()
  for (const change of root.querySelectorAll<HTMLElement>('ol button')) {
    change.click()
    await looked()
  }
  expect(seen.value).toHaveLength(3)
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
  expect([title!.textContent, text!.textContent]).toEqual(['Removed: Option', 'Removed: Once by three years.'])
  // One line, the word in front of the heading; for the rest of the block it is only heard.
  expect(title!.querySelector('p')!.firstElementChild!.className).toBe('ui-diff-line__kind')
  expect(text!.querySelector('p')!.firstElementChild!.className).toBe('ui-visually-hidden')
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

test('a quote of a paragraph that is its own title keeps the old words', async () => {
  let diff: { current: () => DiffChange | undefined; show: (at: number) => void } | undefined
  mount(Diff, () => ({ before: 'Pay in 30 days.', after: 'Pay in 14 days.', ref: (instance: unknown) => { diff = instance as typeof diff } }))
  await settle()
  diff!.show(0)
  expect(quoteOf(diff!.current()!)).toBe('Pay in 14 days.\n> − Pay in 30 days.\n> + Pay in 14 days.')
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
    'Total18,400.0019,136.00+736.00',
    `Note${note(4).replace('4', 'Removed: 4')}${note(6).replace('6', 'Added: 6')}`,
    'ReferenceemptyPO 2026-1187',
  ])
  const more = [...root.querySelectorAll('button')].find((button) => button.textContent === '1 field stayed the same')!
  more.click()
  await settle()
  expect(rows()).toHaveLength(4)
  expect(more.getAttribute('aria-expanded')).toBe('true')
})

test('fields: no fields is no result, and all alike can be opened, also while a value changes', async () => {
  const fields = ref<DiffField[]>([])
  const { root } = mount(DiffFields, () => ({ fields: fields.value }))
  await settle()
  expect(root.textContent).toBe('No fields to compare')
  fields.value = [{ key: 'seller', label: 'Seller', before: 'Brandt', after: 'Brandt' }]
  await settle()
  expect(root.textContent).toBe('Nothing changed in 1 field')
  root.querySelector('button')!.click()
  await settle()
  expect([...root.querySelectorAll('[role="cell"]')].map((cell) => cell.textContent)).toEqual(['Brandt', 'Brandt'])
  // Two kinds of nothing are no difference.
  fields.value = [...fields.value, { key: 'reference', label: 'Reference', before: null, after: ' ' }]
  await settle()
  expect(root.querySelectorAll('[role="row"][data-same]')).toHaveLength(2)
  root.querySelector('button')!.click()
  await settle()
  expect(root.textContent).toBe('Nothing changed in 2 fields')
})

test('fields: a difference that was given is one, also where both values look alike', async () => {
  const { root } = mount(DiffFields, () => ({ fields: [{ key: 'price', label: 'Price', before: '1.00', after: '1.00', change: '+0.004', tone: 'warning' }] }))
  await settle()
  expect(root.textContent).not.toContain('Nothing changed')
  expect(root.querySelector('[data-tone="warning"]')!.textContent).toBe('+0.004')
})

test('fields: a narrow place keeps the names of both sides, and both values of a row that is the same', async () => {
  width = 340
  const { root } = mount(DiffFields, () => ({ beforeLabel: 'Order', afterLabel: 'Invoice', fields: [{ key: 'a', label: 'Pallets', before: '24', after: '22', change: '2 missing', tone: 'danger' }, { key: 'b', label: 'Seller', before: 'Brandt', after: 'Brandt' }] }))
  await settle()
  const heads = [...root.querySelectorAll('[role="columnheader"]')]
  expect(heads.map((head) => [head.textContent, head.querySelector('.ui-visually-hidden') !== null])).toEqual([['Field', true], ['Order', false], ['Invoice', false], ['Difference', true]])
  root.querySelector('button')!.click()
  await settle()
  expect([...root.querySelectorAll('[data-same] [role="cell"]')].map((cell) => cell.textContent)).toEqual(['Brandt', 'Brandt', ''])
  expect(root.querySelector('[data-tone="danger"]')!.textContent).toBe('2 missing')
})

test('lines: a line break at the end is a difference where only one of the two has it', async () => {
  const after = ref('MODE=prod\n')
  const { root } = mount(Diff, () => ({ kind: 'lines', before: 'MODE=prod', after: after.value }))
  await settle()
  expect([root.querySelectorAll('[data-change]').length, root.textContent!.includes('Both versions have the same text.')]).toEqual([1, false])
  after.value = 'MODE=prod'
  await settle()
  expect(root.textContent).toContain('Both versions have the same text.')
})

test('lines: the old line and the new one of one number have two names for their buttons', async () => {
  const { root } = mount(Diff, () => ({ kind: 'lines', before: 'Users\nAllow', after: 'Users\nDeny', commentable: true }))
  await settle()
  const names = [...root.querySelectorAll('.ui-diff-line__comment')].map((button) => button.getAttribute('aria-label'))
  expect(names).toEqual(['Comment on line 1', 'Comment on the removed line 2', 'Comment on line 2'])
})
