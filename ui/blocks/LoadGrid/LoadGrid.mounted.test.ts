// LoadGrid mounted: the keys, what a move tells the page, a refusal and a failure, the card, the dialog and
// a proposal. Px do not exist here: dragging with a pointer was tried in browsers.
import { afterEach, describe, expect, test } from 'bun:test'
import { ref } from 'vue'
import { key, mount, settle, until, type Mounted } from '../../../scripts/test/mount'
import type { LoadItem, LoadMove, LoadPeriod, LoadRow } from './load'
import LoadGrid from './LoadGrid.vue'

let view: Mounted | undefined
const gone = ref(false)
afterEach(() => {
  view?.unmount()
  view = undefined
  gone.value = false
})

const periods: LoadPeriod[] = [{ key: 'w6', label: 'This week', now: true }, { key: 'w7', label: 'Next week' }]
const rows: LoadRow[] = [{ id: 'tom', label: 'Tomasz', capacity: 4, group: 'Workshop' }, { id: 'leyla', label: 'Leyla', capacity: { w6: 4 }, away: { w7: 'Away' }, group: 'Workshop' }, { id: 'jonas', label: 'Jonas', capacity: 4, group: 'Fitting' }]
const items: LoadItem[] = [
  { id: 'a', label: '214 Stairs', text: '214', amount: 4, row: 'tom', period: 'w6', state: 'running' }, { id: 'b', label: '219 Table', text: '219', amount: 2, row: 'tom', period: 'w6' },
  { id: 'c', label: '206 Doors', text: '206', amount: 2, row: 'jonas', period: 'w6', state: 'done' }, { id: 'd', label: '180 Bench', text: '180', amount: 3 },
]
function show(more: Record<string, unknown> = {}) {
  view = mount(LoadGrid, () => ({ rows, periods, items, label: 'Work', heading: 'Person', unit: 'd', tray: true, ...more }))
  const { root } = view
  return {
    root,
    piece: (id: string) => root.querySelector<HTMLElement>(`button[data-load-item="${id}"]`)!,
    cell: (row: string, period: string) => root.querySelector<HTMLElement>(`td[data-load-row="${row}"][data-load-period="${period}"]`)!,
    sum: (row: string, period: string) => root.querySelector<HTMLElement>(`td[data-load-row="${row}"][data-load-period="${period}"] .ui-load__sum`)!.textContent!.replace(/\s/g, ' ').trim(),
    said: () => root.querySelector('[aria-live="assertive"]')!.textContent!.replace(/\s/g, ' '),
    card: () => root.querySelector('.ui-load__card')?.textContent?.replace(/\s/g, ' ') ?? '',
    at: () => (document.activeElement as HTMLElement).dataset['loadItem'],
  }
}
async function press(element: HTMLElement, ...keys: string[]): Promise<void> {
  element.focus()
  for (const each of keys) {
    key(document.activeElement!, each)
    await settle(1)
  }
}
const moving = () => {
  const moves: LoadMove[] = []
  return { moves, move: (move: LoadMove) => { moves.push(move) } }
}

describe('what stands there', () => {
  test('sums with what is too much, in words; who is away; each period with its total', () => {
    const { root, sum, cell } = show()
    expect([sum('tom', 'w6'), sum('jonas', 'w6'), sum('leyla', 'w7')]).toEqual(['6 of 42 d over', '2 of 4', 'Away'])
    expect(cell('leyla', 'w7').textContent).toBe('Away')
    expect([...root.querySelectorAll('.ui-load__total')].map((each) => each.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['8 of 12 d 1 over, 2 d', '0 of 8 d'])
    expect([...root.querySelectorAll('.ui-load__group')].map((each) => each.textContent)).toEqual(['Workshop', 'Fitting'])
    expect(root.querySelector('[data-load-tray]')!.textContent!.replace(/\s/g, ' ')).toBe('Not planned yet3 d180 Bench3 d')
  })
  test('what has no amount yet can be seen, and has its own place beside another one', () => {
    const { piece, sum } = show({ items: [...items, { id: 'n', label: '300 Shelf', text: '300', amount: 0, row: 'jonas', period: 'w6' }, { id: 'm', label: '301 Rail', text: '301', amount: 0, row: 'jonas', period: 'w6' }] })
    const place = (id: string): HTMLElement => piece(id).parentElement!
    expect([sum('jonas', 'w6'), place('c').dataset['unknown'], place('n').dataset['unknown'], place('n').style.getPropertyValue('--nth'), place('m').style.getPropertyValue('--nth')]).toEqual(['2 of 4', undefined, 'true', '0', '1'])
  })
  test('every thing says all of it, where it stands included', () => {
    const { piece } = show()
    const name = (id: string): string => piece(id).getAttribute('aria-label')!.replace(/\s/g, ' ')
    expect([name('b'), name('d')]).toEqual(['219 Table, 2 d, Planned, Tomasz, This week', '180 Bench, 3 d, Not planned yet'])
  })
  test('the number of a short last one can stand behind it: past the line, and only where there is room for that', () => {
    const last = (amount: number, before = 0.5, text = '206', most = 1): string | undefined => {
      const grid = show({ items: [{ ...items[2]!, id: 'x', amount: before }, { ...items[2]!, id: 'y', amount, text }, { ...items[1]!, amount: most }] })
      const { behind } = grid.piece('y').dataset
      view!.unmount()
      return behind
    }
    expect(last(1)).toBe('s')
    // 3.5 of 4: a longer one would stand under the line, and past it there is no room for all of it.
    expect([last(2, 0.5, 'FW-206'), last(3, 0.5, 'FW-206')]).toEqual(['m', undefined])
    // Cut by the line it needs more room for a number of its own.
    expect(last(2.5, 2, '206', 6)).toBe('m')
    // Beyond the line with all of it, it has its whole length for the number.
    expect(last(1, 5, '206', 8)).toBe('s')
  })
  test('with a number of its own a short strip can say that alone; its sentence keeps the whole name', () => {
    const grid = show({ items: [{ id: 'FW-9', label: 'FW-9 Hinge', text: 'FW-9', number: '9', amount: 1, row: 'tom', period: 'w6' }, ...items] })
    expect(grid.piece('FW-9').querySelector('.ui-load__number')!.textContent).toBe('9')
    expect(grid.piece('FW-9').getAttribute('aria-label')).toContain('FW-9 Hinge')
    expect(grid.piece('a').querySelector('.ui-load__number')).toBeNull()
  })
  test('what is wrong with a thing has its own sign, else the triangle, on the strip and in the card', async () => {
    const own = show({ items: items.map((item) => ({ ...item, problem: 'Waits for 180', ...(item.id === 'a' ? { icon: 'ban' } : {}) })) })
    const drawn = (within: Element): string => within.querySelector('svg')!.innerHTML
    expect(drawn(own.piece('a'))).not.toBe(drawn(own.piece('b')))
    expect(drawn(own.piece('b'))).toBe(drawn(own.piece('c')))
    await press(own.piece('a'), 'Enter')
    await until(() => own.root.querySelector('.ui-load__card-problem') !== null)
    const line = own.root.querySelector('.ui-load__card-problem')
    expect([line?.textContent, line && drawn(line)]).toEqual(['Waits for 180', drawn(own.piece('a'))])
  })
  test('one tab stop; arrows go along a row, to the next one and to what is not planned', async () => {
    const { root, piece, at } = show()
    expect(root.querySelectorAll('button[data-load-item][tabindex="0"]').length).toBe(1)
    await press(piece('a'), 'ArrowRight')
    expect(at()).toBe('b')
    await press(piece('b'), 'ArrowDown', 'ArrowDown')
    expect(at()).toBe('d')
  })
})

describe('moving by keys', () => {
  test('up and down is another row, right the next period; every step says what it would be there', async () => {
    const { moves, move } = moving()
    const { piece, said, sum, root } = show({ move })
    await press(piece('b'), ' ', 'ArrowDown', 'ArrowDown')
    expect(said()).toBe('Jonas, This week, 4 of 4 d')
    // Every row of that week says what it would have with it.
    expect([sum('tom', 'w6'), sum('jonas', 'w6'), sum('leyla', 'w6')]).toEqual(['64 of 4', '24 of 4', '02 of 4'])
    expect(root.querySelector('td[data-target]')!.getAttribute('data-load-row')).toBe('jonas')
    await press(piece('b'), ' ')
    expect(moves).toEqual([{ id: 'b', from: { row: 'tom', period: 'w6' }, to: { row: 'jonas', period: 'w6' } }])
  })
  test('below the last row it is out of the plan, and back in from there', async () => {
    const { moves, move } = moving()
    const { piece, said } = show({ move })
    await press(piece('b'), ' ', 'ArrowDown', 'ArrowDown', 'ArrowDown')
    expect(said()).toBe('Not planned yet')
    await press(piece('b'), 'Escape')
    await press(piece('d'), ' ', 'ArrowUp', ' ')
    expect(moves).toEqual([{ id: 'd', from: null, to: { row: 'jonas', period: 'w6' } }])
  })
  test('without `move` nothing is lifted, and what is done stays', async () => {
    const { piece, root } = show()
    await press(piece('b'), ' ')
    expect(root.querySelector('[data-lifted]')).toBeNull()
    view!.unmount()
    const other = show({ move: () => undefined })
    await press(other.piece('c'), ' ')
    expect(other.root.querySelector('[data-lifted]')).toBeNull()
  })
  test('L lists what stands in the cell, and the sum says whose it is', async () => {
    const { piece, root, cell } = show()
    expect(cell('tom', 'w6').querySelector('.ui-load__figures')!.getAttribute('aria-label')!.replace(/\s/g, ' ')).toBe('Tomasz, This week, 6 of 4 d, 2 d over')
    await press(piece('b'), 'l')
    expect([...root.querySelectorAll('.ui-load__list li')].length).toBe(2)
  })
  test('a refusal is said while it is over the place and stands at it afterwards', async () => {
    const { moves, move } = moving()
    const { piece, said, root } = show({ move, refuse: ({ to }: LoadMove) => (to?.row === 'leyla' ? 'Leyla has no key to the workshop.' : undefined) })
    await press(piece('b'), ' ', 'ArrowDown')
    expect(said()).toBe('Leyla, This week. Leyla has no key to the workshop.')
    await press(piece('b'), ' ')
    expect(moves).toEqual([])
    expect(root.querySelector('.ui-load__card[role="alert"]')!.textContent).toBe('219 TableLeyla has no key to the workshop.')
  })
  test('while the server thinks it stands there already; when that fails it goes back and says so', async () => {
    let fail!: (reason: Error) => void
    const { piece, sum, card } = show({ move: () => new Promise((_, reject) => { fail = reject }) })
    await press(piece('b'), ' ', 'ArrowRight', ' ')
    expect([sum('tom', 'w6'), sum('tom', 'w7')]).toEqual(['4 of 4', '2 of 4'])
    fail(new Error('500'))
    await settle()
    expect([sum('tom', 'w6'), sum('tom', 'w7')]).toEqual(['6 of 42 d over', '0 of 4'])
    expect(card()).toContain('Something went wrong')
  })
})

describe('without a drag', () => {
  test('a press shows what it is and what can be done; the next period is one press away', async () => {
    const { moves, move } = moving()
    const { piece, card, root } = show({ move, onOpen: () => undefined })
    piece('b').click()
    await settle(1)
    expect(card()).toBe('219 Table2 d, PlannedThis week: Leyla or Jonas could take itPlanNext weekOpen')
    root.querySelector<HTMLElement>('.ui-load__card button[aria-label="Move to Next week"]')!.click()
    await settle(1)
    expect(moves).toEqual([{ id: 'b', from: { row: 'tom', period: 'w6' }, to: { row: 'tom', period: 'w7' } }])
  })
  test('what nobody can move is opened at once', async () => {
    const opened: string[] = []
    const { piece } = show({ move: () => undefined, onOpen: (item: LoadItem) => opened.push(item.id) })
    piece('c').click()
    await settle(1)
    expect(opened).toEqual(['c'])
  })
  test('the dialog waits for the answer: a no stands in it with what was chosen, and the next try may go', async () => {
    const answers: { resolve: () => void; reject: (reason: Error) => void }[] = []
    const { piece, root } = show({ move: () => new Promise<void>((resolve, reject) => { answers.push({ resolve, reject }) }) })
    await press(piece('b'), 'p')
    const dialog = () => root.querySelector<HTMLDialogElement>('dialog')!
    const choose = (value: string) => { const list = root.querySelector<HTMLSelectElement>('select[name="row"]')!; list.value = value; list.dispatchEvent(new Event('change', { bubbles: true })) }
    const save = async () => { root.querySelector('#ui-load-plan')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await settle(1) }
    choose('jonas')
    await settle(1)
    await save()
    expect([answers.length, dialog().getAttribute('aria-busy')]).toEqual([1, 'true'])
    // What is on its way cannot be called back: nothing says so.
    expect([...dialog().querySelectorAll('button')].filter((each) => each.textContent!.includes('Cancel')).map((each) => each.matches('[disabled], [aria-disabled="true"]'))).toEqual([true])
    answers[0]!.reject(new Error('500'))
    await settle(2)
    expect([dialog().textContent!.includes('Something went wrong'), root.querySelector<HTMLSelectElement>('select[name="row"]')!.value, root.querySelector('.ui-load__card')]).toEqual([true, 'jonas', null])
    await save()
    answers[1]!.resolve()
    await settle(2)
    expect(root.querySelector('#ui-load-plan')).toBeNull()
  })
  test('a person who went while the dialog is open is no place any more', async () => {
    const { moves, move } = moving()
    const { piece, root } = show({ move, get rows() { return gone.value ? rows.slice(0, 2) : rows } })
    await press(piece('b'), 'p')
    const list = root.querySelector<HTMLSelectElement>('select[name="row"]')!
    list.value = 'jonas'
    list.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(1)
    gone.value = true
    await settle(1)
    root.querySelector('#ui-load-plan')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(1)
    expect([moves, root.querySelector('.ui-load-plan__then')!.textContent]).toEqual([[], 'That place is no longer in the plan.'])
  })
  test('P plans: who and when with what is left there, and what both then have', async () => {
    const { piece, root } = show({ move: () => undefined })
    await press(piece('b'), 'p')
    const then = () => [...root.querySelectorAll('.ui-load-plan__then p')].map((each) => each.textContent!.replace(/\s/g, ' '))
    expect(then()).toEqual(['Tomasz, This week: 6 of 4 d'])
    // Where the system draws the list, what is left stands in the name.
    expect([...root.querySelectorAll('select[name="row"] option')].map((each) => each.textContent!.replace(/\s/g, ' '))).toEqual(['Tomasz, here now', 'Leyla, 2 d left', 'Jonas, fits exactly'])
  })
})

describe('proposals, and what is not there', () => {
  test('a proposed move is drawn in both cells and not made', () => {
    const { sum, piece, root } = show({ suggested: [{ id: 'b', from: { row: 'tom', period: 'w6' }, to: { row: 'jonas', period: 'w7' } }] })
    expect([sum('tom', 'w6'), sum('jonas', 'w7')]).toEqual(['64 of 4', '02 of 4'])
    expect(piece('b').closest('td')!.dataset['loadRow']).toBe('jonas')
    expect(root.querySelectorAll('[data-way="went"]').length).toBe(1)
  })
  test('a proposed thing says where it stands and where it would go, and offers no next period from the wrong one', async () => {
    const { piece, card } = show({ move: () => undefined, suggested: [{ id: 'b', from: { row: 'tom', period: 'w6' }, to: { row: 'jonas', period: 'w7' } }] })
    piece('b').click()
    await settle(1)
    expect(card()).toBe('219 Table2 d, Planned, Tomasz, This week, proposed for Jonas, Next weekPlan')
  })
  test('a proposal into a row nobody could read, or that is not allowed, is not drawn', () => {
    const suggested = [{ id: 'b', from: { row: 'tom', period: 'w6' }, to: { row: 'jonas', period: 'w7' } }]
    expect(show({ suggested, rows: rows.map((row) => (row.id === 'jonas' ? { ...row, error: 'Not read.' } : row)) }).sum('tom', 'w6')).toBe('6 of 42 d over')
    view!.unmount()
    expect(show({ suggested, refuse: () => 'No.' }).sum('tom', 'w6')).toBe('6 of 42 d over')
  })
  test('L on a proposed thing lists the cell it is drawn in', async () => {
    const { piece, root } = show({ suggested: [{ id: 'b', from: { row: 'tom', period: 'w6' }, to: { row: 'jonas', period: 'w7' } }] })
    await press(piece('b'), 'l')
    expect([root.querySelector('.ui-load__list')!.getAttribute('aria-label'), root.querySelectorAll('.ui-load__list li').length]).toEqual(['Jonas, Next week', 1])
  })
  test('before anything could be read nobody says that everything is planned', () => {
    const { root } = show({ items: [], error: 'Not read.' })
    expect([root.querySelector('[data-load-tray]'), root.querySelector('table')]).toEqual([null, null])
    view!.unmount()
    // The things are known and the rows not: placeholders, no rows with room in them.
    const early = show({ rows: [], loading: true }).root
    expect([early.querySelectorAll('.ui-load__waiting').length, early.querySelector('.ui-load__total'), early.querySelector('[data-load-tray]')]).toEqual([10, null, null])
  })
  test('what still stands with somebody who is away is said beside the reason', () => {
    const { sum, cell } = show({ items: [{ ...items[1]!, row: 'leyla', period: 'w7' }] })
    expect(sum('leyla', 'w7')).toBe('Away, 2 d2 d over')
    expect(cell('leyla', 'w7').querySelector('button.ui-load__figures')!.getAttribute('aria-label')!.replace(/\s/g, ' ')).toBe('Leyla, Next week, Away, 2 of 0 d, 2 d over')
  })
  test('one row fails alone and offers another try; loading says so; nothing says that too', () => {
    const tried: unknown[] = []
    const { root } = show({ rows: rows.map((row) => (row.id === 'leyla' ? { ...row, error: 'Could not be read.' } : row)), onRetry: (row?: string) => tried.push(row) })
    root.querySelector<HTMLElement>('[data-load-row="leyla"] [role="alert"] button')!.click()
    expect(tried).toEqual(['leyla'])
    expect([...root.querySelectorAll('.ui-load__total')][0]!.textContent!.replace(/\s+/g, ' ')).toContain('8 of 8 d without Leyla')
    view!.unmount()
    const loading = show({ rows: [], items: [], loading: true })
    // Five rows nobody knows yet have strips that can be seen, too.
    expect(Number(loading.root.querySelector<HTMLElement>('.ui-load__strip')!.style.getPropertyValue('--capacity'))).toBeGreaterThan(0.5)
    expect([loading.root.querySelector('.ui-load')!.getAttribute('aria-busy'), loading.root.querySelectorAll('tr[data-load-row]').length]).toEqual(['true', 5])
    view!.unmount()
    expect(show({ rows: [], items: [] }).root.textContent).toContain('Nothing to plan yet')
  })
})
