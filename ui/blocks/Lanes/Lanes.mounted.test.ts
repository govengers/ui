// Lanes mounted: the keys, what a move tells the page, a refusal and a failure, folding, the menu, the dates
// by hand and the table. Px do not exist here: dragging with a pointer was tried in browsers.
import { afterEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import type { LaneItem, LaneMove, LaneRow } from './lanes'
import Lanes from './Lanes.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

// March 2027: the 1st is a Monday.
const plan = (): LaneRow[] => [
  { id: 'work', label: 'Work', bars: [] },
  { id: 'dig', label: 'Dig', parent: 'work', bars: [{ id: 'b1', label: 'Dig the pit', start: '2027-03-01', end: '2027-03-03', state: 'done' }] },
  { id: 'pour', label: 'Pour', parent: 'work', bars: [{ id: 'b2', label: 'Pour the slab', start: '2027-03-04', end: '2027-03-05', after: ['b1'] }] },
  { id: 'walls', label: 'Walls', parent: 'work', bars: [{ id: 'b3', label: 'Walls', start: '2027-03-08', end: '2027-03-10', after: ['b2'] }] },
  { id: 'check', label: 'Check', bars: [{ id: 'm1', label: 'Inspection', at: '2027-03-12', after: ['b3'], fixed: 'Booked with the city' }] },
]
const props = { label: 'Plan', from: '2027-03-01', to: '2027-03-31', working: { days: [1, 2, 3, 4, 5] } }
function show(more: Record<string, unknown> = {}) {
  view = mount(Lanes, () => ({ rows: plan(), ...props, ...more }))
  const { root } = view
  return {
    root,
    bar: (id: string) => root.querySelector<HTMLElement>(`[data-lane-item="${id}"]`)!,
    name: (id: string) => root.querySelector<HTMLElement>(`[data-lane-row="${id}"] [data-lane-title]`)!,
    rows: () => [...root.querySelectorAll<HTMLElement>('.ui-lanes__row')].map((row) => row.dataset['laneRow']),
    said: () => root.querySelector('[aria-live="assertive"]')!.textContent!,
    alert: () => root.querySelector('.ui-lanes__note[role="alert"]')?.textContent ?? '',
    at: () => (document.activeElement as HTMLElement).dataset['laneItem'] ?? (document.activeElement as HTMLElement).closest<HTMLElement>('[data-lane-row]')?.dataset['laneRow'],
  }
}
/** Moves are awaited by the browser too: the answer, then the page. */
async function press(element: HTMLElement, ...keys: (string | [string, KeyboardEventInit])[]): Promise<void> {
  element.focus()
  for (const each of keys) {
    const [name, init] = typeof each === 'string' ? [each] : each
    key(document.activeElement!, name, init)
    await settle(1)
  }
}

describe('what a screen reader gets', () => {
  test('a tree of rows, and every bar says its dates, its length, its state and its links', () => {
    const { root, bar } = show()
    const grid = root.querySelector('[role="treegrid"]')!
    expect([grid.getAttribute('aria-label'), grid.getAttribute('aria-rowcount')]).toEqual(['Plan', '6'])
    expect([...root.querySelectorAll('.ui-lanes__row')].map((row) => [row.getAttribute('aria-level'), row.getAttribute('aria-expanded')])).toEqual([['1', 'true'], ['2', null], ['2', null], ['2', null], ['1', null]])
    expect(bar('b2').getAttribute('aria-label')).toBe('Pour the slab, Thu, Mar 4 to Fri, Mar 5, 2 working days, Planned, after Dig the pit, holds up Walls')
    expect(bar('m1').getAttribute('aria-label')).toBe('Inspection, Fri, Mar 12, Cannot be moved, after Walls, Booked with the city')
  })
  test('one tab stop; arrows go along the rows and through the bars', async () => {
    const { root, name, at } = show()
    const stops = () => [...root.querySelectorAll('.ui-lanes__body [tabindex="0"]')].length
    expect(stops()).toBe(1)
    await press(name('work'), 'ArrowDown', 'ArrowDown')
    expect(at()).toBe('pour')
    await press(name('pour'), 'ArrowRight')
    expect([at(), stops()]).toEqual(['b2', 1])
    await press(document.activeElement as HTMLElement, 'ArrowDown')
    expect(at()).toBe('b3')
  })
  test('left closes a row with rows in it and right opens it; closed it shows their bars', async () => {
    const { root, name, rows } = show()
    await press(name('work'), 'ArrowLeft')
    expect(rows()).toEqual(['work', 'check'])
    expect(root.querySelectorAll('[data-lane-row="work"] [data-lane-item]').length).toBe(3)
    await press(name('work'), 'ArrowRight')
    expect(rows().length).toBe(5)
  })
})

describe('what a row and its bars show', () => {
  test('a second line on one bar makes room for two on all of them', () => {
    const rows = plan()
    rows[2] = { ...rows[2]!, bars: [{ ...rows[2]!.bars[0]!, text: 'B2', detail: '12 m³' } as LaneItem] }
    const { root, bar } = show({ rows })
    expect(root.querySelector('.ui-lanes')!.hasAttribute('data-tall')).toBe(true)
    expect([...bar('b2').querySelectorAll('.ui-lanes__text > span')].map((line) => line.textContent)).toEqual(['B2', '12 m³'])
    expect(bar('b3').querySelector('.ui-lanes__detail')).toBeNull()
  })
  test('with `margins` the room before what is booked stands in its row, live in the hand, and gives way to what is wrong', async () => {
    const { root, bar } = show({ move: () => undefined, margins: true })
    const beside = () => bar('m1').textContent!.replace(/\s+/g, ' ').replace('Inspection', '').trim()
    const measure = () => root.querySelectorAll('[data-lane-row="check"] .ui-lanes__margin').length
    expect([beside(), measure(), root.querySelectorAll('.ui-lanes__margin').length]).toEqual(['2 working days to spare', 1, 1])
    expect(bar('m1').getAttribute('aria-label')).toContain('2 working days to spare')
    await press(bar('b3'), ' ', 'ArrowRight')
    expect([beside(), measure()]).toEqual(['1 working day to spare', 1])
    await press(bar('b3'), 'ArrowRight')
    expect([beside(), measure()]).toEqual(['', 0])
    await press(bar('b3'), 'ArrowRight')
    expect([beside(), measure()]).toEqual(['1 working day too early', 0])
    await press(bar('b3'), 'Escape')
    expect([beside(), measure()]).toEqual(['2 working days to spare', 1])
  })
  test('what cannot begin yet promises no room behind it', () => {
    // The slab ends a week later than the walls begin: until they wait for it, their end says nothing about the inspection.
    const rows = plan()
    rows[2] = { ...rows[2]!, bars: [{ id: 'b2', label: 'Pour the slab', start: '2027-03-04', end: '2027-03-09', after: ['b1'] }] }
    const { root } = show({ rows, move: () => undefined, margins: true })
    expect(root.querySelectorAll('.ui-lanes__margin').length).toBe(0)
  })
  test('without `margins` nobody is told before they ask', () => {
    const { root, bar } = show({ move: () => undefined })
    expect([bar('m1').textContent!.includes('to spare'), root.querySelectorAll('.ui-lanes__margin').length]).toEqual([false, 0])
  })
  test('a row that is fixed has one lock, and none of its bars is lifted', async () => {
    const rows = plan()
    rows[3] = { ...rows[3]!, fixed: 'Promised' }
    const { root, bar } = show({ rows, move: () => undefined })
    expect(root.querySelectorAll('[data-lane-row="walls"] .ui-lanes__locked').length).toBe(1)
    expect(bar('b3').querySelector('svg')).toBeNull()
    expect(bar('b3').getAttribute('aria-label')).toContain('Cannot be moved')
    expect(bar('b3').getAttribute('aria-label')).toContain('Promised')
    await press(bar('b3'), ' ')
    expect(root.querySelector('[data-lifted]')).toBeNull()
  })
  test('the button for the table is not there where the page has a list of its own', () => {
    expect(show().root.querySelector('[data-lanes-swap]')).not.toBeNull()
    view!.unmount()
    expect(show({ asTable: false }).root.querySelector('[data-lanes-swap]')).toBeNull()
  })
})

describe('moving by keys', () => {
  test('without `move` nothing is lifted', async () => {
    const { bar, root } = show()
    await press(bar('b2'), ' ')
    expect(root.querySelector('[data-lifted]')).toBeNull()
  })
  test('Space lifts, an arrow is a day, Space drops: the page gets the whole consequence in its own form', async () => {
    const moves: LaneMove[] = []
    const { bar, said } = show({ move: (move: LaneMove) => { moves.push(move) } })
    await press(bar('b2'), ' ', 'ArrowRight')
    expect(said()).toBe('Fri, Mar 5 to Mon, Mar 8. 1 more moves with it')
    await press(bar('b2'), ' ')
    expect(moves).toEqual([{ id: 'b2', alone: false, conflicts: [], shifts: [{ id: 'b2', row: 'pour', start: '2027-03-05', end: '2027-03-08' }, { id: 'b3', row: 'walls', start: '2027-03-09', end: '2027-03-11' }] }])
  })
  test('Shift moves only the end; Escape puts it back and nothing is told', async () => {
    const moves: LaneMove[] = []
    const { bar, said } = show({ move: (move: LaneMove) => { moves.push(move) } })
    await press(bar('b3'), ' ', ['ArrowRight', { shiftKey: true }])
    expect(said()).toBe('Mon, Mar 8 to Thu, Mar 11')
    await press(bar('b3'), 'Escape')
    expect([moves.length, said()]).toEqual([0, 'Move of Walls cancelled'])
  })
  test('what is done and what is fixed stays; what a fixed one contradicts is said', async () => {
    const { bar, said, root } = show({ move: () => undefined })
    for (const id of ['b1', 'm1']) {
      await press(bar(id), ' ')
      expect(root.querySelector('[data-lifted]')).toBeNull()
    }
    await press(bar('b3'), ' ', 'PageDown')
    expect(said()).toContain('Inspection cannot wait: Walls ends')
    await press(bar('b3'), 'Escape')
  })
  test('a refusal is said in the words of the page, and the page is not asked to move', async () => {
    const moves: LaneMove[] = []
    const { bar, said, alert } = show({ move: (move: LaneMove) => { moves.push(move) }, refuse: ({ shifts: [own] }: LaneMove) => (own.start === '2027-03-05' ? 'The concrete comes on Thursday.' : undefined) })
    await press(bar('b2'), ' ', 'ArrowRight')
    expect(said()).toBe('Fri, Mar 5 to Mon, Mar 8. The concrete comes on Thursday.')
    await press(bar('b2'), ' ')
    expect([moves.length, alert()]).toEqual([0, 'Pour the slabThe concrete comes on Thursday.'])
    // What is fixed is not lifted at all, and says why.
    await press(bar('m1'), ' ')
    expect([moves.length, alert()]).toEqual([0, 'InspectionBooked with the city'])
  })
  test('while the server thinks it stands there already; when that fails it goes back and says why', async () => {
    let fail!: (reason: Error) => void
    const { bar, alert } = show({ move: () => new Promise((_, reject) => { fail = reject }) })
    const label = () => bar('b3').getAttribute('aria-label')!
    await press(bar('b3'), ' ', 'ArrowRight', ' ')
    expect(label()).toContain('Tue, Mar 9 to Thu, Mar 11')
    fail(new Error('500'))
    await settle()
    expect(label()).toContain('Mon, Mar 8 to Wed, Mar 10')
    expect(alert()).toBe('WallsSomething went wrong. Try again in a moment.')
  })
  test('up and down is another row, only where `across` allows it', async () => {
    const moves: LaneMove[] = []
    const across = ref(false)
    const { bar } = show({ move: (move: LaneMove) => { moves.push(move) }, get across() { return across.value } })
    await press(bar('b3'), ' ', 'ArrowUp', ' ')
    expect(moves).toEqual([])
    across.value = true
    await settle(1)
    await press(bar('b3'), ' ', 'ArrowUp', ' ')
    expect(moves[0]!.shifts[0]).toEqual({ id: 'b3', row: 'pour', start: '2027-03-08', end: '2027-03-10' })
  })
})

describe('without a drag', () => {
  test('d opens the dates; a new start takes the end along, and what follows stands under them', async () => {
    const moves: LaneMove[] = []
    const { bar, root } = show({ move: (move: LaneMove) => { moves.push(move) } })
    await press(bar('b2'), 'd')
    const start = root.querySelector<HTMLInputElement>('input[name="start"]')!
    const end = root.querySelector<HTMLInputElement>('input[name="end"]')!
    expect([start.value, end.value]).toEqual(['03/04/2027', '03/05/2027'])
    start.value = '2027-03-05'
    start.dispatchEvent(new Event('input', { bubbles: true }))
    key(start, 'Enter')
    await settle(1)
    expect(end.value).toBe('03/08/2027')
    expect(root.querySelector('.ui-lanes-dates__follows')!.textContent).toContain('Walls moves too')
    root.querySelector<HTMLFormElement>('#ui-lanes-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(1)
    expect(moves[0]!.shifts.map(({ id }) => id)).toEqual(['b2', 'b3'])
  })
  test('the menu of a bar has the page\'s entries first, then the moves', async () => {
    const { bar, root } = show({ move: () => undefined, onOpen: () => undefined, actions: (item: LaneItem) => [{ label: `Write about ${item.label}`, run: () => undefined }] })
    bar('b2').focus()
    await settle(1)
    root.querySelector<HTMLElement>('.ui-lanes__more')!.click()
    await settle(1)
    expect([...document.querySelectorAll('[role="menuitem"]')].map((entry) => entry.textContent!.trim())).toEqual(['Open', 'Write about Pour the slab', 'Earlier by 1 day', 'Later by 1 day', 'End earlier by 1 day', 'End later by 1 day', 'Set datesD'])
  })
})

describe('the other view, and what is not there', () => {
  test('on a phone a step of a run says how long it took, and that it is done goes without saying', async () => {
    const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 390 })
    const at = (seconds: number): number => Date.UTC(2027, 2, 1) + seconds * 1000
    const step = (id: string, start: number, end: number, state: 'done' | 'failed'): LaneRow => ({ id, label: id, bars: [{ id: `b-${id}`, label: id, start: at(start), end: at(end), state }] })
    const { root } = show({ scale: 'elapsed', from: at(0), to: at(120), columns: [{ key: 'cost', label: 'Cost' }], rows: [{ ...step('Read', 0, 19, 'done'), values: { cost: '€0.41' } }, step('Compare', 19, 112, 'failed')] })
    await settle()
    // Its one figure stands where the figure of a step that was done several times stands.
    expect([...root.querySelectorAll('[data-figure]')].map((cell) => cell.textContent)).toEqual(['€0.41', ''])
    expect([...root.querySelectorAll('.ui-lanes-table__when')].map((cell) => cell.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['19s', '1m 33s, after 19sFailed'])
    if (own) Object.defineProperty(HTMLElement.prototype, 'clientWidth', own)
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)['clientWidth']
  })
  test('the table has every bar with its dates, and a row that is one bar of the same name once', async () => {
    const { root } = show({ view: 'table' })
    const rows = [...root.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent!.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '))
    expect(rows).toEqual([
      'Work', 'Dig', 'Dig the pit | Mon, Mar 1 to Wed, Mar 3 | 3 working days | Done', 'Pour', 'Pour the slabafter Dig the pit | Thu, Mar 4 to Fri, Mar 5 | 2 working days | Planned',
      'Wallsafter Pour the slab | Mon, Mar 8 to Wed, Mar 10 | 3 working days | Planned', 'Check', 'Inspectionafter WallsBooked with the city | Fri, Mar 12 | Cannot be moved',
    ])
  })
  test('in the table too a row opens by its name and folds by its arrow', async () => {
    const opened: string[] = []
    const { root } = show({ view: 'table', onOpenRow: (row: LaneRow) => opened.push(row.id) })
    const row = root.querySelector('tbody[data-lane-row="work"]')!
    row.querySelector<HTMLElement>('.ui-lanes-table__open')!.click()
    expect([opened, root.querySelectorAll('tbody').length]).toEqual([['work'], 5])
    const fold = row.querySelector<HTMLElement>('.ui-lanes-table__fold')!
    expect(fold.getAttribute('aria-label')).toContain('Work')
    fold.click()
    await settle(1)
    expect([opened, root.querySelectorAll('tbody').length]).toEqual([['work'], 2])
  })
  test('a row that closes or opens takes what is under it along: the rows slide, what comes waits for its place', async () => {
    for (const view of ['lanes', 'table'] as const) {
      const { root } = show({ view })
      const rows = () => [...root.querySelectorAll<HTMLElement>('.ui-lanes__row, tbody')]
      root.style.setProperty('--ui-motion', '1')
      root.style.setProperty('--ui-duration', '200ms')
      const moved: [string | undefined, unknown][] = []
      const was = HTMLElement.prototype.getBoundingClientRect
      HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) { return { top: rows().indexOf(this) * 40, height: 0 } as DOMRect }
      Object.assign(HTMLElement.prototype, {
        getAnimations: () => [],
        animate(this: HTMLElement, frames: { translate?: string[]; opacity?: number[] }, { delay }: KeyframeAnimationOptions) { moved.push([this.closest<HTMLElement>('[data-lane-row]')?.dataset['laneRow'], frames.translate?.[0] ?? delay]) },
      })
      const fold = () => root.querySelector<HTMLElement>('[data-lane-row="work"] :is(.ui-lanes__fold, .ui-lanes-table__fold)')!
      try {
        fold().click()
        await settle(1)
        expect(moved.splice(0)).toEqual([['check', '0 120px']])
        fold().click()
        await settle(1)
        expect(moved).toEqual([['check', '0 -120px'], ['dig', 80], ['pour', 80], ['walls', 80]])
      } finally {
        HTMLElement.prototype.getBoundingClientRect = was
        for (const name of ['animate', 'getAnimations']) Reflect.deleteProperty(HTMLElement.prototype, name)
      }
    }
  })
  test('in the table a folded row is one line with all that is in it; the way to one of them unfolds it', async () => {
    const lanes = ref<InstanceType<typeof Lanes>>()
    const folded = ref(['work'])
    const rows = plan().map((row) => (row.id === 'walls' ? { ...row, bars: [{ id: 'b3', label: 'Walls', start: '2027-03-05', end: '2027-03-10', after: ['b2'] }] } : row))
    view = mount(defineComponent(() => () => h(Lanes, { ...props, rows, ref: lanes, view: 'table', folded: folded.value, 'onUpdate:folded': (now: readonly string[]) => { folded.value = [...now] } })))
    const said = (): string[] => [...view!.root.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent!.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '))
    expect(said()[0]).toBe('WorkWalls begins 1 working day before Pour the slab has ended | Mon, Mar 1 to Wed, Mar 10 | 8 working days | 1 done, 2 planned')
    expect(said()).toHaveLength(3)
    lanes.value!.goTo('b3')
    await settle(1)
    expect([folded.value, (document.activeElement as HTMLElement).dataset['laneItem']]).toEqual([[], 'b3'])
  })
  test('a run that is not finished ends at its last known moment, not today', () => {
    const { root } = show({ scale: 'elapsed', view: 'table', from: undefined, to: undefined, rows: [{ id: 'a', label: 'Read', bars: [{ id: 'a1', label: 'Read', start: 0, end: 4000, state: 'done' }] }, { id: 'b', label: 'Ask', bars: [{ id: 'b1', label: 'Ask', start: 1000, state: 'running' }] }] })
    expect(root.querySelector('[data-lane-row="b"] .ui-lanes-table__length')!.textContent).toBe('3s')
  })
  test('in a measured run a step that was done several times is one line, and each of them has its own under it', async () => {
    const at = (id: string, start: number, end: number, state: 'done' | 'failed' = 'done') => ({ id, label: 'Test', start, end, state })
    const { root } = show({
      scale: 'elapsed', view: 'table', from: 0, to: 60_000, folded: ['test'],
      rows: [
        { id: 'test', label: 'Test', bars: [at('a1', 0, 10_000), at('a2', 20_000, 32_000, 'failed'), at('a3', 40_000, 50_000, 'failed')] },
        ...[at('b1', 0, 10_000), at('b2', 20_000, 32_000, 'failed'), at('b3', 40_000, 50_000, 'failed')].map((bar, index) => ({ id: bar.id, parent: 'test', label: `${index + 1} of 3`, bars: [bar] })),
      ],
    })
    const rows = (): string[] => [...root.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent!.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '))
    expect(rows()).toEqual(['Test | 0s to 50s | 32s | 2 failed'])
    expect(root.querySelectorAll('.ui-lanes-table__track > i')).toHaveLength(3)
    view!.unmount()
    const open = show({ scale: 'elapsed', view: 'table', from: 0, to: 60_000, rows: [{ id: 'one', label: 'Read', bars: [at('c1', 0, 10_000), at('c2', 20_000, 30_000)] }] })
    // Without rows of their own the bars of a row stand in it as they do in a plan.
    expect(open.root.querySelectorAll('.ui-lanes-table__item')).toHaveLength(2)
  })
  test('by the clock a length is said in full minutes, as its two ends are', () => {
    const { bar } = show({ scale: 'hours', from: '2027-03-01T08:00', to: '2027-03-01T18:00', working: undefined, rows: [{ id: 'gate', label: 'Gate', bars: [{ id: 'v1', label: 'Unload', start: '2027-03-01T09:00:00', end: '2027-03-01T09:42:01' }] }] })
    expect(bar('v1').getAttribute('aria-label')).toContain('42m, ')
  })
  test('the word at the line of now stands whole at both ends of the time', () => {
    const now = Date.now()
    /** From the start of the axis to the middle of the word, and to its end, in px: an hour has 44, a letter 7. */
    const room = (from: number, to: number): [number, number] => {
      const { root } = show({ scale: 'hours', from: new Date(from).toISOString(), to: new Date(to).toISOString(), working: undefined, rows: [{ id: 'gate', label: 'Gate', bars: [] }] })
      const label = root.querySelector<HTMLElement>('.ui-lanes__now-label')!
      const middle = Number(label.style.getPropertyValue('--at')) * 44
      const half = label.textContent!.length * 7 / 2
      const hours = Number(root.querySelector<HTMLElement>('.ui-lanes [style*="--units"], .ui-lanes[style*="--units"]')!.style.getPropertyValue('--units'))
      view!.unmount()
      return [middle - half, hours * 44 - middle - half]
    }
    for (const [from, to] of [[now, now + 8 * 3_600_000], [now - 8 * 3_600_000, now]] as const) {
      const [before, after] = room(from, to)
      expect([before >= 0, after >= 0]).toEqual([true, true])
    }
  })
  test('one row fails alone and offers another try', async () => {
    const tried: unknown[] = []
    const { root } = show({ rows: [...plan(), { id: 'roof', label: 'Roof', bars: [], error: 'Could not be read.' }], onRetry: (row?: string) => tried.push(row) })
    const failed = root.querySelector('[data-lane-row="roof"] [role="alert"]')!
    expect(failed.textContent).toContain('Could not be read.')
    failed.querySelector('button')!.click()
    expect(tried).toEqual(['roof'])
  })
  test('loading has its rows and says so; nothing says that too', () => {
    const { root } = show({ rows: [], loading: true })
    expect([root.querySelector('.ui-lanes')!.getAttribute('aria-busy'), root.querySelectorAll('.ui-lanes__row').length]).toEqual(['true', 6])
    view!.unmount()
    expect(show({ rows: [] }).root.textContent).toContain('Nothing is planned yet')
  })
  test('while the rows are read their names are placeholders, also where the page writes them itself', () => {
    view = mount(defineComponent(() => () => h(Lanes, { ...props, rows: [], loading: true }, { label: ({ row }: { row: LaneRow }) => h('b', row.label) })))
    expect([view.root.querySelectorAll('.ui-lanes__name .ui-skeleton').length, view.root.querySelector('.ui-lanes__name b')]).toEqual([6, null])
  })
  test('the first month that is read says the year, and each January', () => {
    const { root } = show({ scale: 'weeks', from: '2026-11-09', to: '2027-03-31' })
    expect([...root.querySelectorAll('.ui-lanes__group')].map((month) => month.textContent)).toEqual(['November 2026', 'December', 'January 2027', 'February', 'March'])
  })
})
