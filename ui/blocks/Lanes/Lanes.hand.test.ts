// Lanes by hand: what a mouse and a finger do across the rows, the links, the way to the table and back, and
// what stays on the page while it is read again. The rows get boxes by hand: jsdom draws nothing.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { reactive, ref } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { isOwn, own } from '../../changed'
import type { LaneLink, LaneMove, LaneRow } from './lanes'
import Lanes from './Lanes.vue'

const rowHeight = 40
const boxes = Element.prototype.getBoundingClientRect
const under = document.elementFromPoint
let view: Mounted | undefined
/** What was sent gliding, by the id of the bar. */
let glides: [id: string | undefined, options: KeyframeAnimationOptions][] = []
/** How much of their way they have gone; null: they are there. */
let progress: number | null = null
beforeEach(() => {
  glides = []
  progress = null
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const rows = [...document.querySelectorAll('.ui-lanes__row')]
    const at = rows.indexOf(this)
    return at < 0 ? boxes.call(this) : ({ left: 0, right: 800, top: at * rowHeight, bottom: (at + 1) * rowHeight, width: 800, height: rowHeight, x: 0, y: at * rowHeight, toJSON: () => null })
  }
  Element.prototype.animate = function (this: HTMLElement, _: unknown, options: KeyframeAnimationOptions) {
    glides.push([this.dataset['laneItem'], options])
    return { effect: { getComputedTiming: () => ({ progress }) }, finished: Promise.resolve(), cancel: () => undefined, addEventListener: () => undefined } as unknown as Animation
  } as typeof Element.prototype.animate
  Element.prototype.getAnimations = () => []
})
afterEach(async () => {
  view?.unmount()
  view = undefined
  Element.prototype.getBoundingClientRect = boxes
  document.elementFromPoint = under
  delete (Element.prototype as Partial<Element>).animate
  document.documentElement.removeAttribute('style')
  // A release swallows the click that comes with it, until the next task.
  await settle(1)
})

// March 2027: the 1st is a Monday.
const plan = (): LaneRow[] => [
  { id: 'pour', label: 'Pour', bars: [{ id: 'slab', label: 'Pour the slab', start: '2027-03-04', end: '2027-03-05' }] },
  { id: 'walls', label: 'Walls', bars: [{ id: 'wall', label: 'Build the walls', start: '2027-03-08', end: '2027-03-10', after: ['slab'] }] },
  { id: 'check', label: 'Check', bars: [{ id: 'visit', label: 'Inspection', at: '2027-03-17', after: ['wall'], fixed: 'Booked with the city' }] },
  { id: 'roof', label: 'Roof', bars: [] },
]
function show(more: Record<string, unknown> = {}, slots?: Parameters<typeof mount>[2]) {
  const props = reactive<Record<string, unknown>>({ rows: plan(), label: 'Plan', from: '2027-03-01', to: '2027-03-31', working: { days: [1, 2, 3, 4, 5] }, ...more })
  view = mount(Lanes, () => ({ ...props }), slots)
  const { root } = view
  return {
    root, props,
    bar: (id: string) => root.querySelector<HTMLElement>(`[data-lane-item="${id}"]`)!,
    row: (id: string) => root.querySelector<HTMLElement>(`[data-lane-row="${id}"]`)!,
    card: () => root.querySelector('.ui-lanes__note')?.textContent ?? '',
  }
}
async function point(target: EventTarget, type: string, x: number, y: number, init: PointerEventInit = {}): Promise<void> {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: x, clientY: y, ...init }))
  await settle(1)
}

describe('into another row', () => {
  test('the rows that would not take it at that time step back; its own and the one it is held over do not', async () => {
    const { bar, row } = show({ across: true, move: () => undefined, refuse: ({ shifts: [shift] }: LaneMove) => (shift.row === 'walls' ? 'Not there.' : undefined) })
    await point(bar('slab'), 'pointerdown', 100, 20)
    await point(window, 'pointermove', 100, 30)
    await point(window, 'pointermove', 100, 140)
    expect(['pour', 'walls', 'check', 'roof'].filter((id) => row(id).dataset['closed'] !== undefined)).toEqual(['walls'])
    await point(window, 'pointerup', 100, 140)
    expect(row('walls').dataset['closed']).toBeUndefined()
  })
  test('the bar itself stays where it was lifted, for the finger that holds it; the other row shows where it would stand', async () => {
    const moves: LaneMove[] = []
    const { bar, row, root, props } = show({
      across: true,
      move: (move: LaneMove) => {
        moves.push(move)
        props['rows'] = plan().map((each) => ({ ...each, bars: each.id === 'pour' ? [] : each.id === 'roof' ? plan()[0]!.bars : each.bars }))
      },
    })
    const lifted = bar('slab')
    await point(lifted, 'pointerdown', 100, 20)
    await point(window, 'pointermove', 100, 30)
    await point(window, 'pointermove', 100, 140)
    expect([bar('slab') === lifted, row('pour').contains(lifted), lifted.dataset['left']]).toEqual([true, true, 'true'])
    expect([...root.querySelectorAll('[data-lane-comes]')].map((each) => each.closest<HTMLElement>('[data-lane-row]')!.dataset['laneRow'])).toEqual(['roof'])
    await point(window, 'pointerup', 100, 140)
    expect(moves.map((move) => move.shifts[0])).toEqual([{ id: 'slab', row: 'roof', start: '2027-03-04', end: '2027-03-05' }])
    expect([row('roof').contains(bar('slab')), root.querySelectorAll('[data-lane-comes], [data-left], [data-lifted]').length]).toEqual([true, 0])
  })
  test('a refused one goes back, says why, and keeps the focus it had', async () => {
    const { bar, card } = show({ across: true, move: () => undefined, refuse: () => 'The roof is not there yet.' })
    bar('slab').focus()
    await point(bar('slab'), 'pointerdown', 100, 20)
    await point(window, 'pointermove', 100, 30)
    await point(window, 'pointermove', 100, 140)
    await point(window, 'pointerup', 100, 140)
    expect([card(), document.activeElement === bar('slab')]).toEqual(['Pour the slabThe roof is not there yet.', true])
  })
})

describe('what then begins too early', () => {
  test('says so while the bar is still in the hand, and not after it was put back', async () => {
    const { bar, row } = show({ move: () => undefined })
    bar('wall').focus()
    for (const name of [' ', 'PageDown', 'PageDown']) { key(bar('wall'), name); await settle(1) }
    expect([bar('visit').dataset['problem'], row('check').textContent]).toEqual(['true', expect.stringContaining('5 working days too early')])
    key(bar('wall'), 'Escape')
    await settle(1)
    expect(bar('visit').dataset['problem']).toBeUndefined()
  })
})

describe('what may not be', () => {
  const full = (): LaneRow[] => plan().map((row) => (row.id === 'roof' ? { ...row, fixed: 'Promised to the carpenter' } : row.id === 'walls' ? { ...row, bars: [], error: 'Not read.' } : row))
  test('a row that is fixed, or could not be read, takes nothing: it says why, and the keys and the dialog leave it out', async () => {
    const moves: LaneMove[] = []
    const { bar, card, root } = show({ rows: full(), across: true, move: (move: LaneMove) => { moves.push(move) } })
    await point(bar('slab'), 'pointerdown', 100, 20)
    await point(window, 'pointermove', 100, 30)
    await point(window, 'pointermove', 100, 140)
    expect(card()).toContain('Promised to the carpenter')
    await point(window, 'pointerup', 100, 140)
    bar('slab').focus()
    for (const name of [' ', 'ArrowDown', ' ']) { key(bar('slab'), name); await settle(1) }
    expect(moves.map(({ shifts: [own] }) => own.row)).toEqual(['check'])
    key(bar('slab'), 'd')
    await settle(1)
    expect([...root.querySelectorAll('select option')].map((option) => option.textContent!.trim()).filter(Boolean)).toEqual(['Pour', 'Check'])
  })
  test('what is fixed for a whole row is fixed for a bar that says it is not', async () => {
    const moves: LaneMove[] = []
    const { bar } = show({ move: (move: LaneMove) => { moves.push(move) }, rows: plan().map((row) => (row.id === 'pour' ? { ...row, fixed: 'Paid.', bars: [{ ...row.bars[0]!, fixed: false }] } : row)) })
    bar('slab').focus()
    for (const name of [' ', 'ArrowRight', ' ']) { key(bar('slab'), name); await settle(1) }
    expect(moves).toEqual([])
  })
  test('let go of far beside the rows it goes back, and nobody is asked', async () => {
    const moves: LaneMove[] = []
    const { bar, root } = show({ across: true, move: (move: LaneMove) => { moves.push(move) } })
    const scroller = root.querySelector('.ui-lanes__row')!.closest<HTMLElement>('.ui-lanes__box, [role="treegrid"]')!
    scroller.getBoundingClientRect = () => ({ left: 0, right: 800, top: 0, bottom: 160, width: 800, height: 160, x: 0, y: 0, toJSON: () => null })
    await point(bar('slab'), 'pointerdown', 100, 20)
    await point(window, 'pointermove', 100, 30)
    await point(window, 'pointermove', 900, 140)
    await point(window, 'pointerup', 900, 140)
    expect(moves).toEqual([])
    await settle(1)
    await point(bar('slab'), 'pointerdown', 100, 20)
    await point(window, 'pointermove', 100, 30)
    await point(window, 'pointermove', 840, 140)
    await point(window, 'pointerup', 840, 140)
    expect(moves.map((move) => move.shifts[0].row)).toEqual(['roof'])
  })
  test('by the keys it never leaves the time that is shown', async () => {
    const { bar } = show({ move: () => undefined, links: 'near' })
    bar('slab').focus()
    for (const name of [' ', ...Array.from({ length: 8 }, () => 'PageUp')]) { key(document.activeElement!, name); await settle(1) }
    expect([bar('slab')?.dataset['lifted'], document.activeElement === bar('slab')]).toEqual(['keyboard', true])
    key(bar('slab'), 'Escape')
    await settle(1)
  })
  test('in a table the reason stands in the row, where there is no card', async () => {
    const { root } = show({ view: 'table', move: () => undefined, refuse: () => 'Too early.' })
    root.querySelector<HTMLElement>('.ui-lanes-table__end [aria-haspopup="menu"]')!.click()
    await settle(1)
    ;[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((entry) => entry.textContent!.includes('Later'))!.click()
    await settle(1)
    expect(root.querySelector('tbody [role="alert"]')!.textContent).toBe('Too early.')
  })
})

describe('two things at once', () => {
  test('two bars that meet in the hand stand on two lines, and what is contradicted elsewhere says so', async () => {
    const rows = plan().map((row) => (row.id === 'roof' ? { ...row, bars: [{ id: 'beam', label: 'Beam', start: '2027-03-04', end: '2027-03-09' }] } : row))
    const { bar, row, root } = show({ rows, across: true, move: () => undefined })
    await point(bar('slab'), 'pointerdown', 100, 20)
    await point(window, 'pointermove', 100, 30)
    await point(window, 'pointermove', 100, 140)
    const track = (element: HTMLElement) => element.style.getPropertyValue('--track')
    expect([row('roof').style.getPropertyValue('--tracks'), new Set([track(bar('beam')), track(root.querySelector('[data-lane-comes]')!)]).size]).toEqual(['2', 2])
    await point(window, 'pointermove', 100, 20)
    await point(window, 'pointerup', 100, 20)
    // The walls may go up to the inspection; two weeks later it is contradicted in its own row.
    bar('wall').focus()
    for (const name of [' ', 'PageDown', 'PageDown']) { key(bar('wall'), name); await settle(1) }
    expect(bar('visit').hasAttribute('data-problem')).toBe(true)
    key(bar('wall'), 'Escape')
    await settle(1)
    expect(bar('visit').hasAttribute('data-problem')).toBe(false)
  })
  test('what a move overloads beyond the time that is shown is said on the card', async () => {
    const rows: LaneRow[] = [{ id: 'press', label: 'Press', capacity: 8, bars: [
      { id: 'a', label: 'Order 1', start: '2027-03-05', end: '2027-03-05', load: 6 },
      { id: 'b', label: 'Order 2', start: '2027-03-08', end: '2027-03-08', load: 6, after: ['a'] },
      { id: 'c', label: 'Order 3', start: '2027-03-09', end: '2027-03-09', load: 6 },
    ] }]
    const { bar, card } = show({ rows, to: '2027-03-05', move: () => undefined })
    bar('a').focus()
    key(bar('a'), ' ')
    await settle(1)
    expect(card()).not.toContain('of 8')
    // To the Monday is out of sight, so the end alone goes there: the second order gives way onto the third.
    key(bar('a'), 'ArrowRight', { shiftKey: true })
    await settle(1)
    expect(card()).toContain('Press, Mar 9: 12 of 8')
  })
  test('what a day will hold once something is here stands in the place of its sum, and nothing is to spare of what comes later', async () => {
    const day = (id: string, start: string, more: object = {}) => ({ id, label: id, start, end: start, load: 5, ...more })
    const { root, bar, card } = show({ rows: [
      { id: 'press', label: 'Press', capacity: 8, bars: [day('a', '2027-03-01'), day('b', '2027-03-02', { spare: false })], foreseen: [{ at: '2027-03-02', text: 'later 13', label: 'once the parts are here 13 of 8' }, { at: '2027-03-04', text: 'later 9', label: 'once the parts are here 9 of 8' }] },
      { id: 'out', label: 'Out', bars: [day('gone', '2027-03-08', { after: ['a', 'b'], fixed: true })] },
    ], move: () => undefined, zoom: 2.5 })
    const sums = [...root.querySelectorAll<HTMLElement>('.ui-lanes__sum')]
    expect(sums.map((sum) => [sum.textContent, sum.hasAttribute('data-later')])).toEqual([['5', false], ['later 13', true], ['later 9', true]])
    expect(sums[1]!.getAttribute('aria-label')).toBe('Press, Mar 2: 5 of 8, once the parts are here 13 of 8')
    bar('a').focus()
    await settle(1)
    expect(card()).toContain('to spare')
    bar('b').focus()
    await settle(1)
    expect(card()).not.toContain('to spare')
  })
  test('the dates say it before they are saved, of what gives way as well: the sums of the board lie behind them', async () => {
    const day = (id: string, start: string, load: number, after: string[] = []) => ({ id, label: id, start, end: start, load, after })
    const { bar, root } = show({ rows: [
      { id: 'press', label: 'Press', capacity: 8, bars: [day('a', '2027-03-01', 6), day('c', '2027-03-04', 6)] },
      { id: 'paint', label: 'Paint', capacity: 8, bars: [day('b', '2027-03-02', 5, ['a']), day('d', '2027-03-05', 5), day('e', '2027-03-09', 12)] },
    ], move: () => undefined })
    bar('a').focus()
    key(bar('a'), 'd')
    await settle(1)
    const follows = (): string => root.querySelector('.ui-lanes-dates__follows')!.textContent!
    expect(follows()).not.toContain('of 8')
    const start = root.querySelector<HTMLInputElement>('input[name="start"]')!
    start.value = '2027-03-04'
    start.dispatchEvent(new Event('input', { bubbles: true }))
    key(start, 'Enter')
    await settle(1)
    expect(follows()).toContain('Press, Mar 4: 12 of 8')
    expect(follows()).toContain('Paint, Mar 5: 10 of 8')
    // Too full already, and no fuller by this.
    expect(follows()).not.toContain('Mar 9')
  })
  test('the dates name every day that becomes too full: there is room for all of them, on the card for three', async () => {
    const at = (id: string, start: string, load: number, after: string[] = []) => ({ id, label: id, start, end: start, load, after })
    const steps = ['cut', 'weld', 'coat', 'build']
    const { bar, root } = show({ rows: steps.map((step, index) => ({ id: step, label: step, capacity: 8, bars: [at(step, `2027-03-0${index + 1}`, 6, index === 0 ? [] : [steps[index - 1]!]), at(`${step} two`, `2027-03-${String(index + 9).padStart(2, '0')}`, 6)] })), move: () => undefined })
    bar('cut').focus()
    key(bar('cut'), 'd')
    await settle(1)
    const start = root.querySelector<HTMLInputElement>('input[name="start"]')!
    start.value = '2027-03-09'
    start.dispatchEvent(new Event('input', { bubbles: true }))
    key(start, 'Enter')
    await settle(1)
    expect(root.querySelectorAll('.ui-lanes-dates__follows p[data-problem]')).toHaveLength(4)
  })
  test('while the dates are open the bar goes away, and the dialog with it', async () => {
    const { bar, root, props } = show({ move: () => undefined })
    bar('slab').focus()
    key(bar('slab'), 'd')
    await settle(1)
    expect(root.querySelector('#ui-lanes-dates')).not.toBeNull()
    props['rows'] = plan().slice(1)
    await settle(1)
    expect(root.querySelector('#ui-lanes-dates')).toBeNull()
  })
  test('what somebody else ties meanwhile is kept when the dates are saved, and what they cut stays cut', async () => {
    const [moves, links]: [LaneMove[], LaneLink[]] = [[], []]
    const { bar, root, props } = show({ move: (move: LaneMove) => { moves.push(move) }, link: (link: LaneLink) => { links.push(link) } })
    bar('wall').focus()
    key(bar('wall'), 'd')
    await settle(1)
    const start = root.querySelector<HTMLInputElement>('input[name="start"]')!
    start.value = '2027-03-09'
    start.dispatchEvent(new Event('input', { bubbles: true }))
    key(start, 'Enter')
    await settle(1)
    // Theirs: the walls wait for the permit now, and no longer for the slab.
    props['rows'] = [...plan().map((row) => (row.id === 'walls' ? { ...row, bars: [{ ...row.bars[0]!, after: ['permit'] }] } : row)), { id: 'paper', label: 'Paper', bars: [{ id: 'permit', label: 'Permit', start: '2027-03-01', end: '2027-03-02' }] }]
    await settle(1)
    expect([...root.querySelectorAll('.ui-lanes-dates li[data-value]:not(.ui-token-leave-active)')].map((token) => token.getAttribute('data-value'))).toEqual(['permit'])
    root.querySelector<HTMLFormElement>('#ui-lanes-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(1)
    expect([links, moves.map((move) => move.id)]).toEqual([[], ['wall']])
  })
  test('the end of what runs moves from the menu, also after a press with the mouse; a second finger changes nothing', async () => {
    const moves: LaneMove[] = []
    const rows = plan().map((row) => (row.id === 'pour' ? { ...row, bars: [{ ...row.bars[0]!, state: 'running' as const }] } : row))
    const { bar, root } = show({ rows, move: (move: LaneMove) => { moves.push(move) } })
    await point(bar('slab'), 'pointerdown', 100, 20)
    await point(window, 'pointerup', 100, 20)
    bar('slab').focus()
    await settle(1)
    root.querySelector<HTMLElement>('.ui-lanes__more')!.click()
    await settle(1)
    ;[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((entry) => entry.textContent!.includes('End later'))!.click()
    await settle(1)
    expect(moves.map(({ shifts: [shift] }) => shift.end)).toEqual(['2027-03-08'])
    // The offset of the first finger holds: 160 px to the right, whatever another one touches.
    await point(bar('wall'), 'pointerdown', 100, 60)
    await point(bar('slab'), 'pointerdown', 500, 20, { isPrimary: false, pointerId: 2 })
    await point(window, 'pointermove', 100, 65)
    await point(window, 'pointermove', 104, 60)
    await point(window, 'pointerup', 104, 60)
    expect(moves.length).toBe(1)
  })
  test('the dialog waits for the answer to a move: a no stands in it with what was put in, and the next try may go', async () => {
    const answers: { resolve: () => void; reject: (reason: Error) => void }[] = []
    const { bar, root } = show({ move: () => new Promise<void>((resolve, reject) => { answers.push({ resolve, reject }) }) })
    bar('wall').focus()
    key(bar('wall'), 'd')
    await settle(1)
    const start = () => root.querySelector<HTMLInputElement>('input[name="start"]')
    start()!.value = '2027-03-09'
    start()!.dispatchEvent(new Event('input', { bubbles: true }))
    key(start()!, 'Enter')
    await settle(1)
    const save = async () => { root.querySelector('#ui-lanes-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await settle(1) }
    await save()
    expect([answers.length, root.querySelector('dialog')!.getAttribute('aria-busy')]).toEqual([1, 'true'])
    const typed = start()!.value
    answers[0]!.reject(new Error('500'))
    await settle(2)
    expect([root.querySelector('dialog')!.textContent!.includes('Something went wrong'), start()!.value, root.querySelector('.ui-lanes__note')]).toEqual([true, typed, null])
    await save()
    answers[1]!.resolve()
    await settle(2)
    expect(root.querySelector('#ui-lanes-dates')).toBeNull()
  })
  test('what was picked to wait for and is gone when the dates are saved is not tied', async () => {
    const links: LaneLink[] = []
    const permit: LaneRow = { id: 'paper', label: 'Paper', bars: [{ id: 'permit', label: 'Permit', start: '2027-03-01', end: '2027-03-02' }] }
    const { bar, root, props } = show({ rows: [...plan(), permit], move: () => undefined, link: (link: LaneLink) => { links.push(link) } })
    bar('wall').focus()
    key(bar('wall'), 'd')
    await settle(1)
    const input = root.querySelector<HTMLInputElement>('input[name="after"]')!
    input.focus()
    input.value = 'Permit'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    key(input, 'Enter')
    await settle(1)
    expect(root.querySelector('.ui-lanes-dates li[data-value="permit"]')).not.toBeNull()
    props['rows'] = plan()
    await settle(1)
    root.querySelector('#ui-lanes-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(1)
    expect(links).toEqual([])
  })
  test('while it is on its way the dialog is not cancelled; a day off that was put in is said as the day it becomes', async () => {
    let done = (): void => undefined
    const { bar, root } = show({ move: () => new Promise<void>((resolve) => { done = resolve }) })
    bar('wall').focus()
    key(bar('wall'), 'd')
    await settle(1)
    const start = root.querySelector<HTMLInputElement>('input[name="start"]')!
    start.value = '2027-03-13'
    start.dispatchEvent(new Event('input', { bubbles: true }))
    key(start, 'Enter')
    await settle(1)
    expect(root.querySelector('.ui-lanes-dates__follows')!.textContent).toContain('Mon, Mar 15')
    const cancel = () => [...root.querySelectorAll('dialog button')].find((button) => button.textContent!.trim() === 'Cancel') as HTMLButtonElement
    expect(cancel().disabled).toBe(false)
    root.querySelector('#ui-lanes-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(1)
    expect(cancel().disabled).toBe(true)
    done()
    await settle(2)
    expect(root.querySelector('#ui-lanes-dates')).toBeNull()
  })
  test('a mark for the beginning of a day has that day in the dialog, and keeps it', async () => {
    const moves: LaneMove[] = []
    const rows: LaneRow[] = [{ id: 'in', label: 'Deliveries', bars: [{ id: 'truck', label: 'Castors', at: '2027-03-10', early: true }] }]
    const { bar, root } = show({ rows, move: (move: LaneMove) => { moves.push(move) } })
    bar('truck').focus()
    key(bar('truck'), 'd')
    await settle(1)
    const start = root.querySelector<HTMLInputElement>('input[name="start"]')!
    expect(start.value).toContain('10')
    start.value = '2027-03-11'
    start.dispatchEvent(new Event('input', { bubbles: true }))
    key(start, 'Enter')
    await settle(1)
    root.querySelector('#ui-lanes-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(1)
    expect(moves.map((move) => move.shifts[0].start)).toEqual(['2027-03-11'])
  })
  test('when a link is not saved the dialog stays with what was put in, and nothing is moved', async () => {
    const moves: LaneMove[] = []
    const { bar, root } = show({ move: (move: LaneMove) => { moves.push(move) }, link: () => Promise.reject(new Error('Down')) })
    bar('wall').focus()
    key(bar('wall'), 'd')
    await settle(1)
    root.querySelector<HTMLElement>('.ui-lanes-dates [aria-label*="Pour the slab"]')!.click()
    await settle(1)
    root.querySelector<HTMLFormElement>('#ui-lanes-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(1)
    expect([moves.length, root.querySelector('dialog')!.textContent!.includes('Something went wrong. Try again in a moment.')]).toEqual([0, true])
  })
})

describe('the sums of a day', () => {
  test('in the table each day that is too full opens the same card; a row with rows in it adds up theirs', async () => {
    const rows: LaneRow[] = [{ id: 'hall', label: 'Hall', capacity: 8, bars: [] }, ...work().map((row) => ({ ...row, parent: 'hall', capacity: 20 }))]
    const { root } = show({ rows, view: 'table' }, { load: ({ row, load }: { row: LaneRow; load: number }) => `${row.id} ${load}` })
    const full = [...root.querySelectorAll<HTMLElement>('.ui-lanes-table__over button')]
    expect(full.map((each) => each.textContent)).toEqual(['Mon, Mar 1: 12 of 8'])
    full[0]!.click()
    await settle(1)
    expect(root.querySelector('.ui-lanes__load')?.textContent ?? root.textContent).toContain('hall 12')
  })
  const work = (): LaneRow[] => [
    { id: 'weld', label: 'Welding', capacity: 8, bars: [{ id: 'one', label: 'One', start: '2027-03-01', end: '2027-03-01', load: 6 }, { id: 'two', label: 'Two', start: '2027-03-01', end: '2027-03-02', load: 6 }] },
    { id: 'coat', label: 'Coating', bars: [] },
  ]
  test('the keys reach them after the last bar, and what stands in the card is counted while it is open', async () => {
    const seen: unknown[] = []
    const { bar, root, props } = show({ rows: work(), move: () => undefined }, { load: ({ row, load, items }: { row: LaneRow; load: number; items: { id: string }[] }) => { seen.push([row.id, load, items.length]); return 'card' } })
    const at = (): string => (document.activeElement as HTMLElement).getAttribute('aria-label')!
    bar('two').focus()
    key(document.activeElement!, 'ArrowRight')
    expect(at()).toBe('Welding, Mar 1: 12 of 8, 4 too much')
    key(document.activeElement!, 'ArrowRight')
    expect(at()).toBe('Welding, Mar 2: 6 of 8')
    // The dates are those of a bar: a sum has none.
    key(document.activeElement!, 'd')
    await settle(1)
    expect(root.querySelector('#ui-lanes-dates')).toBeNull()
    key(document.activeElement!, 'ArrowLeft'); key(document.activeElement!, 'ArrowLeft')
    expect(document.activeElement === bar('two')).toBe(true)
    root.querySelector<HTMLElement>('[data-lane-sum]')!.click()
    await settle(1)
    props['rows'] = work().map((row) => ({ ...row, bars: row.bars.slice(1) }))
    await settle(1)
    expect([seen[0], seen.at(-1)]).toEqual([['weld', 12, 2], ['weld', 6, 1]])
  })
})

describe('the letters of a look', () => {
  test('when they arrive the names are measured anew, also after the page was ready', async () => {
    const fonts = Object.assign(document.createElement('i'), { ready: Promise.resolve() })
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts })
    let calls = 0
    const { root } = show()
    await settle(1)
    const probe = root.querySelector('[data-lanes-probe]')!
    const real = globalThis.getComputedStyle
    globalThis.getComputedStyle = ((element: Element) => { if (element === probe) calls += 1; return real(element) }) as typeof globalThis.getComputedStyle
    fonts.dispatchEvent(new Event('loadingdone'))
    expect(calls).toBe(1)
    view!.unmount()
    view = undefined
    fonts.dispatchEvent(new Event('loadingdone'))
    expect(calls).toBe(1)
    globalThis.getComputedStyle = real
    delete (document as unknown as { fonts?: unknown }).fonts
  })
})

describe('what is moved is seen going', () => {
  test('its time is read from the look, also where that is counted by the browser', async () => {
    // What every look says: a token that is a calc() comes back as its text.
    for (const [name, value] of [['--ui-duration', '200ms'], ['--ui-duration-move', 'max(0.01ms, calc(200ms * 1))'], ['--ui-motion', '1']]) document.documentElement.style.setProperty(name!, value!)
    const { bar } = show({ move: () => undefined })
    bar('slab').focus()
    for (const name of [' ', 'PageDown']) { key(bar('slab'), name); await settle(1) }
    expect(glides.map(([id, { duration }]) => [id, duration])).toEqual([['slab', 200], ['wall', 200]])
    key(bar('slab'), ' ')
    await settle(1)
  })
  test('what the person took back slides, what somebody else changed is just there', async () => {
    for (const [name, value] of [['--ui-duration', '200ms'], ['--ui-motion', '1']]) document.documentElement.style.setProperty(name!, value!)
    const { props } = show()
    // An act of a test before, in this file or another, may still count: for 10 s at most (changed.ts).
    while (isOwn()) await settle(5)
    const later = (start: string, end: string): LaneRow[] => plan().map((row) => (row.id === 'pour' ? { ...row, bars: [{ id: 'slab', label: 'Pour the slab', start, end }] } : row))
    props['rows'] = later('2027-03-02', '2027-03-03')
    await settle(1)
    expect(glides).toEqual([])
    own(() => { props['rows'] = later('2027-03-04', '2027-03-05') })
    await settle(1)
    expect(glides.map(([id]) => id)).toEqual(['slab'])
  }, 15_000)
  test('the line of a link goes along with its bar, from the place it left', async () => {
    for (const [name, value] of [['--ui-duration', '200ms'], ['--ui-motion', '1']]) document.documentElement.style.setProperty(name!, value!)
    const { root, props } = show({ links: 'all' })
    const leaves = (): number => Number(/^M([\d.]+) /.exec(root.querySelector('.ui-lanes__links > path')!.getAttribute('d')!)![1])
    const before = leaves()
    progress = 0
    own(() => { props['rows'] = plan().map((row) => (row.id === 'pour' ? { ...row, bars: [{ id: 'slab', label: 'Pour the slab', start: '2027-03-01', end: '2027-03-02' }] } : row)) })
    await settle(1)
    const set = leaves()
    progress = 0.5
    await Bun.sleep(40)
    const half = leaves()
    progress = null
    await Bun.sleep(40)
    const there = leaves()
    expect(set).toBeCloseTo(before)
    expect(there).toBeLessThan(before - 1)
    expect(half).toBeCloseTo((before + there) / 2)
  })
})

describe('room to spare', () => {
  test('what is booked and would come too early says by how much in the same column', () => {
    const late = plan().map((row) => (row.id === 'check' ? { ...row, bars: [{ ...row.bars[0]!, at: '2027-03-09' } as LaneRow['bars'][number]] } : row))
    const { row } = show({ rows: late, columns: [{ key: 'spare', label: 'To spare', of: 'spare' }] })
    const value = row('check').querySelector<HTMLElement>('.ui-lanes__value')!
    expect([value.textContent!.startsWith('-'), value.dataset['wrong']]).toEqual([true, 'true'])
  })
  test('a row says the least of all in it: what is booked lacks days there, however far the rest may slip', () => {
    const { row } = show({
      rows: [
        { id: 'all', label: 'All', bars: [] },
        ...plan().map((each) => ({ ...each, parent: 'all' })),
        { id: 'old', label: 'Frame', parent: 'all', bars: [{ id: 'frame', label: 'Frame', start: '2027-03-01', end: '2027-03-10', state: 'done' }] },
        { id: 'late', label: 'Late', parent: 'all', bars: [{ id: 'hand', label: 'Handover', at: '2027-03-08', after: ['frame'], fixed: true }] },
      ],
      folded: ['all'], columns: [{ key: 'spare', label: 'To spare', of: 'spare' }],
    })
    const value = row('all').querySelector<HTMLElement>('.ui-lanes__value')!
    expect([value.textContent, value.dataset['wrong']]).toEqual(['-2 days', 'true'])
  })
  test('a column says it for every row, and with what is in the hand: a longer bar leaves the ones before it less', async () => {
    const { bar, row } = show({ move: () => undefined, columns: [{ key: 'spare', label: 'To spare', of: 'spare' }] })
    const said = (id: string): string => row(id).querySelector('.ui-lanes__value')!.textContent!
    expect([said('pour'), said('walls')]).toEqual(['5 days', '5 days'])
    bar('wall').focus()
    for (const [name, init] of [[' ', {}], ['ArrowRight', { shiftKey: true }]] as const) { key(bar('wall'), name, init); await settle(1) }
    expect([said('pour'), said('walls')]).toEqual(['4 days', '4 days'])
    // The bar in the hand says the same as the column, not what was left before.
    expect(bar('wall').getAttribute('aria-label')).toContain('4 working days to spare before Inspection')
  })
  test('how far it may go before something fixed is said with the bar, and none where nothing fixed follows', () => {
    const { bar } = show({ move: () => undefined })
    expect(bar('wall').getAttribute('aria-label')).toContain('5 working days to spare before Inspection')
    expect(bar('slab').getAttribute('aria-label')).toContain('5 working days to spare before Inspection')
    expect(bar('visit').getAttribute('aria-label')).not.toContain('to spare')
  })
  test('who cannot move anything is not told', () => {
    expect(show().bar('wall').getAttribute('aria-label')).not.toContain('to spare')
  })
})

describe('links', () => {
  test('from the foot of one bar to another; a circle is refused in words', async () => {
    const links: LaneLink[] = []
    const { bar, card, root } = show({ link: (link: LaneLink) => { links.push(link) } })
    const pull = async (from: string, to: string): Promise<void> => {
      document.elementFromPoint = () => bar(to)
      await point(bar(from).querySelector('.ui-lanes__tie')!, 'pointerdown', 100, 20)
      await point(window, 'pointermove', 120, 40)
      await point(window, 'pointermove', 140, 60)
    }
    await pull('slab', 'visit')
    expect([card(), root.querySelector('.ui-lanes')!.getAttribute('data-state')]).toEqual(['InspectionStarts after Pour the slab', 'tying'])
    await point(window, 'pointerup', 140, 60)
    expect(links).toEqual([{ id: 'visit', after: 'slab', cut: false }])
    await pull('wall', 'slab')
    await point(window, 'pointerup', 140, 60)
    expect([links.length, card()]).toEqual([1, 'Pour the slabBuild the walls already comes after Pour the slab.'])
  })
  test('what the page refuses is said with its sentence, and the dialog does not offer it', async () => {
    const links: LaneLink[] = []
    const { bar, card, root } = show({ link: (link: LaneLink) => { links.push(link) }, refuseLink: ({ after }: Pick<LaneLink, 'id' | 'after'>) => (after === 'slab' ? 'The slab holds nothing up.' : undefined) })
    document.elementFromPoint = () => bar('visit')
    await point(bar('slab').querySelector('.ui-lanes__tie')!, 'pointerdown', 100, 20)
    await point(window, 'pointermove', 120, 40)
    await point(window, 'pointermove', 140, 60)
    await point(window, 'pointerup', 140, 60)
    expect([links.length, card()]).toEqual([0, 'InspectionThe slab holds nothing up.'])
    bar('visit').focus()
    key(bar('visit'), 'd')
    await settle()
    const input = root.querySelector<HTMLInputElement>('input[name="after"]')!
    input.focus()
    input.value = 'slab'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    expect(document.querySelectorAll('[role="option"]').length).toBe(0)
  })
  test('without `link` there is no foot, and the dialog says only the dates', async () => {
    const { bar, root } = show({ move: () => undefined })
    bar('wall').focus()
    key(bar('wall'), 'd')
    await settle(1)
    expect(root.querySelectorAll('.ui-lanes__tie, input[name="after"]').length).toBe(0)
  })
  test('in the dialog: one is cut there, for something fixed too, and what would close a circle is not offered', async () => {
    const links: LaneLink[] = []
    const { bar, root } = show({ link: (link: LaneLink) => { links.push(link) } })
    bar('visit').focus()
    key(bar('visit'), 'd')
    await settle()
    expect(root.querySelector('input[name="start"]')).toBeNull()
    root.querySelector<HTMLElement>('button[aria-label="Remove Build the walls"]')!.click()
    await settle(1)
    root.querySelector<HTMLFormElement>('#ui-lanes-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(1)
    expect(links).toEqual([{ id: 'visit', after: 'wall', cut: true }])
    key(bar('slab'), 'd')
    bar('slab').focus()
    key(bar('slab'), 'd')
    await settle()
    const input = root.querySelector<HTMLInputElement>('input[name="after"]')!
    input.focus()
    input.value = 'Build'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    expect([...document.querySelectorAll('[role="option"]')].map((option) => option.textContent)).toEqual([])
  })
})

describe('what stays', () => {
  test('the focus goes along to the table and back', async () => {
    const { root } = show()
    const swap = () => root.querySelector<HTMLElement>('[data-lanes-swap]')!
    swap().focus()
    swap().click()
    await settle(1)
    expect([!!root.querySelector('table'), document.activeElement === swap()]).toEqual([true, true])
    swap().click()
    await settle(1)
    expect([!!root.querySelector('table'), document.activeElement === swap()]).toEqual([false, true])
  })
  test('from outside one gets to a bar in the table, too', async () => {
    const grid = ref<InstanceType<typeof Lanes>>()
    view = mount(Lanes, () => ({ rows: plan(), label: 'Plan', view: 'table', ref: grid }))
    grid.value!.goTo('wall')
    await settle(1)
    expect((document.activeElement as HTMLElement).dataset['laneItem']).toBe('wall')
  })
  test('the bar that is open beside it comes into sight, and one that is seen already moves nothing', async () => {
    const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
    const lefts: number[] = []
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 700 })
    Element.prototype.scrollTo = function (this: Element, to?: number | ScrollToOptions) { lefts.push(Math.round((to as ScrollToOptions).left!)); this.scrollLeft = (to as ScrollToOptions).left!; this.dispatchEvent(new Event('scroll')) } as Element['scrollTo']
    try {
      // Without the day it is: in March 2027 the plan would open at that one.
      const { props } = show({ selected: undefined, scale: 'days', now: false })
      await settle(2)
      props['selected'] = 'slab'
      await new Promise((resolve) => setTimeout(resolve, 40))
      lefts.length = 0
      props['selected'] = 'wall'
      await settle(2)
      expect(lefts).toEqual([])
      props['selected'] = 'visit'
      await settle(2)
      expect(lefts).toHaveLength(1)
      await new Promise((resolve) => setTimeout(resolve, 40))
      props['selected'] = 'slab'
      await settle(2)
      expect(lefts).toHaveLength(2)
      expect(lefts[1]!).toBeLessThan(lefts[0]!)
    } finally {
      delete (Element.prototype as Partial<Element>).scrollTo
      if (own) Object.defineProperty(HTMLElement.prototype, 'clientWidth', own)
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>)['clientWidth']
    }
  })
  test('what is paused says so and has begun: it does not go to another day', async () => {
    const rows = plan()
    Object.assign(rows[0]!.bars[0]!, { state: 'paused' })
    const { bar } = show({ rows, move: () => undefined, resize: false })
    expect([bar('slab').getAttribute('aria-label')!.includes('Paused'), bar('slab').dataset['grip']]).toEqual([true, 'none'])
  })
  test('the menus of bars with one name say which one it is', async () => {
    const steps: LaneRow[] = ['Cut', 'Weld'].map((label, at) => ({ id: label, label, bars: [{ id: label, label: 'WO-4419', start: `2027-03-0${at + 1}`, end: `2027-03-0${at + 1}` }] }))
    const { root } = show({ rows: [...steps, plan()[0]!], view: 'table', move: () => undefined })
    const names = [...root.querySelectorAll('[data-lane-menu] button[aria-label]')].map((button) => button.getAttribute('aria-label'))
    expect(names).toEqual(['Actions for WO-4419, Cut, Mon, Mar 1', 'Actions for WO-4419, Weld, Tue, Mar 2', 'Actions for Pour the slab'])
  })
  test('while it is read again the bars are there; the table waits too, and scrolls in the height it was given', async () => {
    const { root, props } = show({ loading: true, view: 'table', height: '20rem' })
    expect([root.textContent!.includes('Pour the slab'), root.querySelectorAll('.ui-skeleton').length]).toEqual([true, 0])
    expect(root.querySelector<HTMLElement>('.ui-lanes-table')!.style.maxBlockSize).toBe('20rem')
    props['view'] = 'lanes'
    await settle(1)
    expect([root.querySelectorAll('[data-lane-item]').length, root.querySelectorAll('.ui-lanes__waiting').length]).toEqual([3, 0])
    props['rows'] = []
    props['view'] = 'table'
    await settle(1)
    expect(root.querySelectorAll('.ui-skeleton').length).toBeGreaterThan(5)
  })
  test('in the plan of one day its day is said once, over it', () => {
    const at = (hour: number): number => new Date(2027, 2, 4, hour).getTime()
    const { bar, root } = show({ scale: 'hours', from: at(6), to: at(18), rows: [{ id: 'door', label: 'Door 1', bars: [{ id: 'lorry', label: 'Steel', start: at(9), end: at(11) }] }], working: undefined })
    expect(bar('lorry').getAttribute('aria-label')).toBe('Steel, 9:00 AM to 11:00 AM, 2h, Planned')
    expect(root.querySelector('.ui-lanes__scale')!.getAttribute('aria-label')).toBe('Plan, Thursday, March 4')
  })
})

describe('a long plan', () => {
  test('rows far out of sight have their name and say what is in them, but draw no bars; the one with the tab stop does', async () => {
    let see!: (entries: { target: Element; isIntersecting: boolean }[]) => void
    const real = globalThis.IntersectionObserver
    globalThis.IntersectionObserver = class {
      private readonly tell: typeof see
      constructor(tell: typeof see) {
        this.tell = tell
      }
      observe(target: Element): void { if (target.matches('.ui-lanes__row')) see = this.tell }
      disconnect(): void {}
      unobserve(): void {}
    } as unknown as typeof IntersectionObserver
    const rows = Array.from({ length: 60 }, (_, n): LaneRow => ({ id: `r${n}`, label: `Row ${n}`, bars: [{ id: `b${n}`, label: `Job ${n}`, start: '2027-03-04', end: '2027-03-05' }] }))
    const { root, bar, row } = show({ rows })
    await settle(1)
    expect(root.querySelectorAll('[data-lane-item]').length).toBe(60)
    see([...root.querySelectorAll('.ui-lanes__row')].map((target, n) => ({ target, isIntersecting: n < 20 && n > 0 })))
    await settle(1)
    expect([root.querySelectorAll('[data-lane-item]').length, !!bar('b0'), !!bar('b30')]).toEqual([20, true, false])
    expect(row('r30').querySelector('[role="gridcell"]')!.getAttribute('aria-label')).toBe('Job 30')
    globalThis.IntersectionObserver = real
  })
})
