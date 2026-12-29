// LoadGrid by hand: who has time while something is held over a period, where it then stands, the focus after a
// drop with the mouse, one period at a time, and what stays while it is read again. Boxes are given by hand.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { reactive } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { tooltipDelay } from '../../Tooltip/tooltip'
import type { LoadItem, LoadMove, LoadPeriod, LoadRow } from './load'
import LoadGrid from './LoadGrid.vue'

const box = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON: () => null })
const boxes = Element.prototype.getBoundingClientRect
let wide = 1000
let view: Mounted | undefined
beforeEach(() => {
  wide = 1000
  // Rows of 40 px, the names 200 px wide, every period 200.
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const row = this.closest('tr[data-load-row]')
    const at = [...document.querySelectorAll('tr[data-load-row]')].indexOf(row!)
    if (!row || !['TR', 'TD', 'TH'].includes(this.tagName)) return boxes.call(this)
    return this === row ? box(0, at * 40, 1000, 40) : box([...row.children].indexOf(this) * 200, at * 40, 200, 40)
  }
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => wide })
})
afterEach(async () => {
  view?.unmount()
  view = undefined
  Element.prototype.getBoundingClientRect = boxes
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
  // A release swallows the click that comes with it, until the next task.
  await settle(1)
})

const periods: LoadPeriod[] = [{ key: 'w6', label: 'This week', now: true }, { key: 'w7', label: 'Next week' }]
const rows: LoadRow[] = [{ id: 'tom', label: 'Tomasz', capacity: 4 }, { id: 'leyla', label: 'Leyla', capacity: 4 }, { id: 'jonas', label: 'Jonas', capacity: 4 }]
const items = (): LoadItem[] => [
  { id: 'a', label: '214 Stairs', text: '214', amount: 3, row: 'tom', period: 'w6' }, { id: 'b', label: '219 Table', text: '219', amount: 2, row: 'tom', period: 'w6' },
  { id: 'c', label: '206 Doors', text: '206', amount: 3, row: 'jonas', period: 'w6' }, { id: 'd', label: '180 Bench', text: '180', amount: 1, row: 'jonas', period: 'w6' },
]
function show(more: Record<string, unknown> = {}) {
  const props = reactive<Record<string, unknown>>({ rows, periods, items: items(), label: 'Work', unit: 'd', ...more })
  props['move'] ??= ({ id, to }: LoadMove) => { props['items'] = (props['items'] as LoadItem[]).map((item) => (item.id === id ? { ...item, row: to!.row, period: to!.period } : item)) }
  view = mount(LoadGrid, () => ({ ...props }))
  const { root } = view
  const cell = (row: string, period = 'w6') => root.querySelector<HTMLElement>(`td[data-load-row="${row}"][data-load-period="${period}"]`)!
  return {
    root, props, cell,
    piece: (id: string) => root.querySelector<HTMLElement>(`button[data-load-item="${id}"]`)!,
    card: () => root.querySelector('.ui-load__card')?.textContent ?? '',
    /** The things of a cell in the order they stand, those with something beyond the line marked. */
    order: (row: string, period = 'w6') => [...cell(row, period).querySelectorAll<HTMLElement>('button[data-load-item]')].map((each) => `${each.dataset['loadItem']}${each.dataset['over'] === undefined ? '' : '!'}`).join(' '),
  }
}
async function point(target: EventTarget, type: string, x: number, y: number): Promise<void> {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: x, clientY: y }))
  await settle(1)
}
async function pull(piece: HTMLElement, x: number, y: number): Promise<void> {
  await point(piece, 'pointerdown', 250, 20)
  await point(window, 'pointermove', 260, 24)
  await point(window, 'pointermove', x, y)
}

test('several too short for their number have theirs behind the line in the order of the boxes; one alone keeps it at itself', async () => {
  // Two periods of 496 px, the sum beside the strip: 384 px for five days, 77 for one.
  wide = 1200
  const day = (id: string, amount: number, row: string): LoadItem => ({ id, label: `${id} Doors`, text: id, amount, row, period: 'w6' })
  const { cell, piece } = show({ items: [day('412', 0.25, 'tom'), day('416', 0.3, 'tom'), day('419', 0.25, 'leyla'), day('424', 3, 'leyla'), day('427', 3, 'jonas'), day('431', 0.25, 'jonas')] })
  await settle()
  const names = (row: string): string | undefined => cell(row).querySelector('.ui-load__names')?.textContent
  expect([names('tom'), names('leyla'), names('jonas')]).toEqual(['412, 416', undefined, undefined])
  expect(['412', '416'].map((id) => [piece(id).dataset['bare'], piece(id).dataset['behind']])).toEqual([['true', undefined], ['true', undefined]])
  expect(piece('431').dataset['behind']).toBe('s')
})

describe('who has time for it', () => {
  test('every row of that period says what it would have, and who may not have it steps back', async () => {
    const { piece, cell, card } = show({ refuse: ({ to }: LoadMove) => (to?.row === 'leyla' ? 'Leyla has no key.' : undefined) })
    await pull(piece('b'), 300, 100)
    expect(cell('jonas').dataset['target']).toBe('true')
    expect([cell('leyla').dataset['barred'], cell('leyla').querySelector('.ui-load__sum')!.textContent, cell('jonas').dataset['barred']]).toEqual(['true', '0 of 4', undefined])
    // The cells say all of it: no card lies over the sums somebody compares.
    expect(card()).toBe('')
    await point(window, 'pointermove', 300, 60)
    expect(card()).toContain('Leyla has no key.')
    await point(window, 'pointerup', 300, 60)
  })
})

describe('to one scale', () => {
  test('lifted it is asked at once, before it is held anywhere else; what may not be changes no sum of the period', async () => {
    const { root, piece, cell } = show({ refuse: ({ to }: LoadMove) => (to?.period === 'w7' ? 'Closed.' : undefined) })
    const total = (at: number) => root.querySelectorAll('.ui-load__total')[at]!.textContent!.replace(/\s+/g, ' ').trim()
    await point(piece('b'), 'pointerdown', 250, 20)
    await point(window, 'pointermove', 260, 24)
    expect([cell('leyla').querySelector('.ui-load__sum')!.textContent, cell('jonas').querySelector('.ui-load__sum')!.textContent!.replace(/\s/g, ' ')]).toEqual(['02 of 4', '46 of 42 d over'])
    await point(window, 'pointermove', 500, 60)
    expect([total(0), total(1)]).toEqual(['9 of 12 d 1 over, 1 d', '0 of 12 d'])
    await point(window, 'pointerup', 500, 60)
  })
  test('a thing is as long over the place it would go to as it was where it stood', async () => {
    const { piece, cell } = show({ items: items().map((item) => (item.id === 'b' ? { ...item, amount: 9 } : item)) })
    const long = (row: string) => [...cell(row).querySelectorAll<HTMLElement>('.ui-load__place')].at(-1)!.style.getPropertyValue('--size')
    await pull(piece('b'), 300, 60)
    const there = Number(long('leyla'))
    await point(window, 'pointerup', 300, 60)
    // Nothing else stands there: in the hand and after it was put down it has the same length.
    expect(Number(long('leyla'))).toBeCloseTo(there)
  })
  test('one that moved changes no length anywhere: the scale only grows, until other rows are shown', async () => {
    const { root, props, piece, cell } = show({ items: items().map((item) => (item.id === 'b' ? { ...item, amount: 5 } : item)) })
    const long = (id: string) => piece(id).closest<HTMLElement>('.ui-load__place')!.style.getPropertyValue('--size')
    const before = [long('a'), long('c')]
    await pull(piece('b'), 300, 60)
    await point(window, 'pointerup', 300, 60)
    expect(cell('leyla').contains(piece('b'))).toBe(true)
    expect([long('a'), long('c')]).toEqual(before)
    props['rows'] = rows.slice(0, 1)
    await settle(1)
    expect(root.querySelectorAll('tr[data-load-row]').length).toBe(1)
    expect(Number(long('a'))).toBeGreaterThan(Number(before[0]))
  })
})

describe('put down with the mouse', () => {
  test('nothing covers what the move did: no card for what now lies under the pointer until it goes on', async () => {
    const { piece, card } = show()
    const rest = () => new Promise((resolve) => setTimeout(resolve, tooltipDelay + 40))
    await pull(piece('b'), 300, 100)
    await point(window, 'pointerup', 300, 100)
    await point(piece('b'), 'pointerover', 300, 100)
    await point(piece('c'), 'pointerover', 303, 102)
    await rest()
    expect(card()).toBe('')
    await point(piece('b'), 'pointerover', 330, 100)
    await rest()
    expect(card()).toContain('219 Table')
  })
})

describe('a pointer that rests', () => {
  test('gets no card for what a page brings under it, and one as soon as it goes to a thing', async () => {
    const { piece, card } = show()
    const rest = () => new Promise((resolve) => setTimeout(resolve, tooltipDelay + 40))
    await point(document.body, 'pointermove', 300, 100)
    await point(piece('b'), 'pointerover', 300, 100)
    await rest()
    expect(card()).toBe('')
    await point(piece('b'), 'pointerover', 310, 100)
    await rest()
    expect(card()).toContain('219 Table')
  })
})

describe('where it then stands', () => {
  test('at the end of its cell, so that it is the one beyond the line, in the hand and after the drop; the focus goes along', async () => {
    const { piece, cell, order } = show()
    expect(order('jonas')).toBe('c d')
    piece('b').focus()
    await pull(piece('b'), 300, 100)
    expect([...cell('jonas').querySelectorAll('.ui-load__place')].at(-1)!.querySelector('[data-way="comes"]')).not.toBeNull()
    await point(window, 'pointerup', 300, 100)
    expect([order('jonas'), document.activeElement === piece('b')]).toEqual(['c d b!', true])
  })
  test('what the page moved, a proposal that was applied, stands last too; taken back, it has its old place', async () => {
    const { props, order } = show()
    props['items'] = items().map((item) => (item.id === 'a' ? { ...item, row: 'jonas' } : item))
    await settle(1)
    expect([order('jonas'), order('tom')]).toEqual(['c d a!', 'b'])
    props['items'] = items()
    await settle(1)
    expect(order('tom')).toBe('a b!')
  })
})

describe('one period at a time', () => {
  test('the button that turns the page keeps the focus, also at the last one', async () => {
    wide = 360
    const { root } = show()
    await settle(1)
    const next = () => [...root.querySelectorAll<HTMLButtonElement>('thead button')].at(-1)!
    // It says where it leads.
    expect(next().getAttribute('aria-label')).toBe('Next: Next week')
    next().focus()
    next().click()
    await settle()
    expect([root.querySelector('.ui-load__when')!.textContent, next().getAttribute('aria-disabled'), document.activeElement === next()]).toEqual(['Next week', 'true', true])
  })
  test('moved to the next period from its card, one goes along with it, and back when that was not saved', async () => {
    wide = 360
    let fail: (() => void) | undefined
    const { root, piece } = show({ move: () => new Promise((_, reject) => { fail = () => reject(new Error('500')) }) })
    await settle(1)
    const seen = () => root.querySelector('.ui-load__when')!.textContent
    piece('d').focus()
    piece('d').click()
    await settle(1)
    root.querySelector<HTMLElement>('.ui-load__card-onward')!.click()
    await settle(2)
    expect([seen(), document.activeElement === piece('d')]).toEqual(['Next week', true])
    fail!()
    await settle(2)
    expect([seen(), piece('d') !== null]).toEqual(['This week', true])
  })
  test('under a finger one that is too short for it gives the list of its cell', async () => {
    wide = 360
    const { root, piece } = show()
    await settle(1)
    const tap = async (id: string, width: number) => {
      Object.defineProperty(piece(id), 'clientWidth', { configurable: true, value: width })
      piece(id).dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerType: 'touch' }))
      await settle(1)
      return [root.querySelector('.ui-load__list') !== null, root.querySelector('.ui-load__card') !== null]
    }
    expect(await tap('d', 60)).toEqual([false, true])
    expect(await tap('d', 20)).toEqual([true, false])
  })
})

describe('one period at a time, by the keys', () => {
  test('the page turns with the thing in the hand, and back when it is put back; the focus stays with it', async () => {
    wide = 360
    const { root, piece } = show()
    await settle(1)
    const seen = () => root.querySelector('.ui-load__when')!.textContent
    piece('b').focus()
    for (const name of [' ', 'ArrowRight']) { key(document.activeElement!, name); await settle(1) }
    expect([seen(), document.activeElement === piece('b')]).toEqual(['Next week', true])
    key(document.activeElement!, 'Escape')
    await settle(2)
    expect([seen(), document.activeElement === piece('b')]).toEqual(['This week', true])
  })
})

describe('a no that comes late', () => {
  test('where one period is seen, it turns back to the thing and its reason, also after the keys', async () => {
    wide = 360
    let fail: (() => void) | undefined
    const { root, piece, card } = show({ move: () => new Promise((_, reject) => { fail = () => reject(new Error('500')) }) })
    await settle(1)
    const seen = () => root.querySelector('.ui-load__when')!.textContent
    piece('b').focus()
    for (const name of [' ', 'ArrowRight', ' ']) { key(document.activeElement!, name); await settle(1) }
    expect(seen()).toBe('Next week')
    fail!()
    await settle(3)
    expect([seen(), document.activeElement === piece('b'), card().includes('Something went wrong')]).toEqual(['This week', true, true])
  })
  test('refused when its rows are gone: the reason stands over the grid, with its name, until it is closed', async () => {
    let fail: (() => void) | undefined
    const { root, props, piece } = show({ move: () => new Promise((_, reject) => { fail = () => reject(new Error('500')) }) })
    await settle(1)
    piece('b').focus()
    for (const name of [' ', 'ArrowDown', ' ']) { key(document.activeElement!, name); await settle(1) }
    Object.assign(props, { rows: [{ id: 'ruth', label: 'Ruth', capacity: 4 }], items: [] })
    await settle(1)
    fail!()
    await settle(2)
    const said = () => root.querySelector('.ui-load__failed')?.textContent ?? ''
    expect(said()).toStartWith('219 Table: ')
    root.querySelector<HTMLElement>('.ui-load__failed button')!.click()
    await settle(1)
    expect(said()).toBe('')
  })
  test('of two moves the second one is refused: it falls back to where the first one put it', async () => {
    const answers: ((went: boolean) => void)[] = []
    const { piece, order } = show({ move: () => new Promise<void>((went, fail) => answers.push((yes) => (yes ? went() : fail(new Error('no'))))) })
    const down = async () => { piece('b').focus(); for (const name of [' ', 'ArrowDown', ' ']) { key(document.activeElement!, name); await settle(1) } }
    await down()
    answers[0]!(true)
    await settle(1)
    await down()
    expect(order('jonas')).toBe('c d b!')
    answers[1]!(false)
    await settle(2)
    expect([order('tom'), order('leyla'), order('jonas')]).toEqual(['a', 'b', 'c d'])
  })
})

describe('what stands in a cell, by name', () => {
  test('its sum lists all of it; what is chosen there has its card', async () => {
    const { root, cell, card } = show()
    cell('tom').querySelector<HTMLElement>('button.ui-load__figures')!.click()
    await settle(1)
    const list = root.querySelector('.ui-load__list')!
    expect([list.getAttribute('aria-label'), list.querySelector('.ui-load__list-line')!.textContent!.replace(/\s/g, ' ')]).toEqual(['Tomasz, This week', '5 of 4 d1 d over'])
    expect([...list.querySelectorAll('li')].map((each) => each.textContent!.replace(/\s/g, ' '))).toEqual(['214 Stairs3 d', '219 Table2 d'])
    list.querySelectorAll('button')[1]!.click()
    await settle(1)
    expect(card()).toContain('219 Table')
  })
})

describe('what may not be', () => {
  test('a row nobody could read has no place, no share in the totals, and gives the focus to its first thing when it is back', async () => {
    const broken = rows.map((row) => (row.id === 'jonas' ? { ...row, error: 'Not read.' } : row))
    const { root, props, piece, order } = show({ rows: broken, onRetry: () => { props['rows'] = rows } })
    expect(root.querySelector('.ui-load__total')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('5 of 8 d without Jonas 1 over, 1 d')
    await pull(piece('b'), 300, 100)
    await point(window, 'pointerup', 300, 100)
    expect(order('tom')).toBe('a b!')
    const again = root.querySelector<HTMLElement>('.ui-load__broken button')!
    again.focus()
    again.click()
    await settle(2)
    expect(document.activeElement === piece('c')).toBe(true)
  })
  test('moved by somebody else while its dialog is open, what was not touched follows and what was chosen stays', async () => {
    const { root, props, piece } = show()
    piece('b').focus()
    key(piece('b'), 'p')
    await settle(1)
    const at = (name: string) => root.querySelector<HTMLSelectElement>(`#ui-load-plan select[name="${name}"]`)!
    const elsewhere = (row: string) => { props['items'] = items().map((item) => (item.id === 'b' ? { ...item, row } : item)) }
    elsewhere('jonas')
    await settle(1)
    expect(at('row').value).toBe('jonas')
    at('period').value = 'w7'
    at('period').dispatchEvent(new Event('change', { bubbles: true }))
    await settle(1)
    elsewhere('leyla')
    await settle(1)
    expect([at('row').value, at('period').value]).toEqual(['jonas', 'w7'])
  })
  test('held by somebody else while its dialog is open, it is not moved', async () => {
    const { root, props, piece } = show()
    piece('b').focus()
    key(piece('b'), 'p')
    await settle(1)
    expect(root.querySelector('#ui-load-plan')).not.toBeNull()
    props['items'] = items().map((item) => (item.id === 'b' ? { ...item, fixed: true } : item))
    await settle(1)
    expect(root.querySelector('#ui-load-plan')).toBeNull()
  })
  test('far beside the grid there is no place: letting go there puts it back', async () => {
    const { root, piece, order } = show()
    root.querySelector<HTMLElement>('.ui-load')!.getBoundingClientRect = () => box(0, 0, 1000, 160)
    await pull(piece('b'), 1200, 100)
    await point(window, 'pointerup', 1200, 100)
    expect([order('tom'), order('jonas')]).toEqual(['a b!', 'c d'])
  })
})

describe('what stays', () => {
  test('answered before the data has it, it stays where it was put, and the focus with it', async () => {
    let answer!: () => void
    const { props, piece, cell } = show({ move: () => new Promise<void>((resolve) => { answer = resolve }) })
    piece('b').focus()
    for (const name of [' ', 'ArrowDown', ' ']) { key(document.activeElement!, name); await settle(1) }
    const there = piece('b')
    expect(cell('leyla').contains(there)).toBe(true)
    answer()
    await settle(2)
    expect([piece('b') === there, document.activeElement === there]).toEqual([true, true])
    props['items'] = items().map((item) => (item.id === 'b' ? { ...item, row: 'leyla' } : item))
    await settle(2)
    expect([piece('b') === there, document.activeElement === there]).toEqual([true, true])
  })
  test('with room for it a row is one line, and the sum stands beside its strip', async () => {
    const roomy = () => view!.root.querySelector('.ui-load')!.hasAttribute('data-roomy')
    show()
    await settle(1)
    expect(roomy()).toBe(true)
    view!.unmount()
    wide = 700
    show()
    await settle(1)
    expect(roomy()).toBe(false)
  })
  test('while it is read again the things are there; the first time there are placeholders', async () => {
    const { root, props } = show({ loading: true })
    expect([root.querySelectorAll('button[data-load-item]').length, root.querySelectorAll('.ui-load__waiting').length, root.querySelector('.ui-load')!.getAttribute('aria-busy')]).toEqual([4, 0, 'true'])
    props['items'] = []
    await settle(1)
    expect(root.querySelectorAll('.ui-load__waiting').length).toBe(6)
  })
  test('one with ten times too much does not press the others flat, and all of it can be reached', () => {
    const { cell } = show({ items: Array.from({ length: 20 }, (_, n) => ({ id: `x${n}`, label: `Job ${n}`, amount: 2, row: 'tom', period: 'w6' })) })
    const places = [...cell('tom').querySelectorAll<HTMLElement>('.ui-load__place')].map((each) => [Number(each.style.getPropertyValue('--at')), Number(each.style.getPropertyValue('--size'))])
    expect(places.slice(0, 2)).toEqual([[0, 0.2], [0.2, 0.2]])
    expect(places.every(([, size]) => size! > 0.02)).toBe(true)
    expect(places.at(-1)![0]! + places.at(-1)![1]!).toBeCloseTo(1)
  })
})
