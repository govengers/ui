// Lanes by hand: what a mouse and a finger do across the rows, the links, the way to the table and back, and
// what stays on the page while it is read again. The rows get boxes by hand: jsdom draws nothing.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { reactive } from 'vue'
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
beforeEach(() => {
  glides = []
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const rows = [...document.querySelectorAll('.ui-lanes__row')]
    const at = rows.indexOf(this)
    return at < 0 ? boxes.call(this) : ({ left: 0, right: 800, top: at * rowHeight, bottom: (at + 1) * rowHeight, width: 800, height: rowHeight, x: 0, y: at * rowHeight, toJSON: () => null })
  }
  Element.prototype.animate = function (this: HTMLElement, _: unknown, options: KeyframeAnimationOptions) {
    glides.push([this.dataset['laneItem'], options])
    return { finished: Promise.resolve(), cancel: () => undefined, addEventListener: () => undefined } as unknown as Animation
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
function show(more: Record<string, unknown> = {}) {
  const props = reactive<Record<string, unknown>>({ rows: plan(), label: 'Plan', from: '2027-03-01', to: '2027-03-31', working: { days: [1, 2, 3, 4, 5] }, ...more })
  view = mount(Lanes, () => ({ ...props }))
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
})

describe('room to spare', () => {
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
      constructor(private readonly tell: typeof see) {}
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
