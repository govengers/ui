// drag: when a press becomes a drag, what falls where, the keys, the focus, and what is said. Boxes are
// given by hand: jsdom draws nothing. How it feels and scrolls was measured in browsers.
import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { key, mount, settle, type Mounted } from '../scripts/test/mount'
import { shortcuts } from './shortcuts'
import { indexAmong, inOrder, useDrag, useDragKeys, useSent, withGap, type DragOptions, type Lift } from './drag'

let view: Mounted
let dropped: unknown[] = []
beforeEach(() => { dropped = [] })

const rowHeight = 40
const rect = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON: () => null })
/** A list of rows of 40 px, drawn as a consumer would. */
function list(options: Partial<DragOptions<number>> & { keys?: boolean; inner?: () => unknown; press?: () => void } = {}) {
  const items = ref(['a', 'b', 'c', 'd'].map((id) => ({ id })))
  let drag!: ReturnType<typeof useDrag<number>>
  view = mount(defineComponent(() => {
    drag = useDrag<number>({
      ...inOrder(() => items.value.map((item) => item.id)),
      drop: ({ ids, spot, mod }) => {
        dropped.push([ids.join(''), spot, mod])
        const others = items.value.filter((item) => !ids.includes(item.id))
        items.value = [...others.slice(0, spot), ...ids.map((id) => ({ id })), ...others.slice(spot)]
      },
      name: (ids) => ids.join(' and '),
      where: (spot) => `place ${spot + 1}`,
      ...options,
    })
    const shown = computed(() => withGap(items.value, drag.lift.value, drag.lift.value?.spot, items.value.filter((item) => drag.lift.value?.ids.includes(item.id))))
    return () => h('main', [h('ul', shown.value.map((entry) => (entry.kind === 'gap'
      ? h('li', { key: 'gap', class: 'gap' })
      : h('li', { key: entry.item.id, id: entry.item.id, tabindex: options.keys ? 0 : undefined, ...drag.item(entry.item.id, { keys: options.keys ?? false }) }, [
          entry.item.id, options.inner?.() as never, options.keys ? undefined : h('button', { type: 'button', ...drag.grip(entry.item.id, options.press ? { press: options.press } : {}) }),
        ])))), h(drag.Words), h('button', { id: 'other' })])
  }))
  const boxes = Element.prototype.getBoundingClientRect
  // Every row stands where it is drawn; an unseen one takes no room.
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const rows = [...view.root.querySelectorAll('ul > li')].filter((row) => row.getAttribute('data-lifted') !== 'pointer')
    const at = rows.indexOf(this)
    return at < 0 ? boxes.call(this) : rect(0, at * rowHeight, 200, rowHeight)
  }
  const unmount = view.unmount
  view.unmount = () => { Element.prototype.getBoundingClientRect = boxes; unmount() }
  return {
    items, drag,
    row: (id: string) => document.getElementById(id)!,
    grip: (id: string) => document.getElementById(id)!.querySelector<HTMLElement>('[data-drag-grip]')!,
    order: () => [...view.root.querySelectorAll('ul > li')].map((row) => (row.className === 'gap' ? '_' : row.getAttribute('data-lifted') === 'pointer' ? `(${row.id})` : row.id)).join(''),
    said: () => view.root.querySelector('[aria-live]')!.textContent!,
  }
}
afterEach(async () => {
  view?.unmount()
  jest.useRealTimers()
  // A release swallows the click that comes with it, until the next task.
  await settle(1)
})
function pointer(target: EventTarget, type: string, y: number, init: PointerEventInit = {}): Event {
  const event = new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: 20, clientY: y, ...init })
  target.dispatchEvent(event)
  return event
}
const ghosts = () => [...document.querySelectorAll<HTMLElement>('[data-drag-ghost]')]

describe('by pointer', () => {
  test('a press becomes a drag after 4 px; the place opens under it, and the thing lands there', async () => {
    const { row, order, said } = list()
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 63)
    await nextTick()
    expect([order(), ghosts().length]).toEqual(['abcd', 0])
    pointer(window, 'pointermove', 105)
    await nextTick()
    // Its own element stays: a finger's events end with the element they began on.
    expect([order(), ghosts().length]).toEqual(['a(b)c_d', 1])
    pointer(window, 'pointermove', 5)
    await nextTick()
    expect(order()).toBe('_a(b)cd')
    pointer(window, 'pointerup', 5)
    await settle(1)
    expect([order(), dropped, said(), ghosts().length]).toEqual(['bacd', [['b', 0, false]], 'b moved to place 1', 0])
  })
  test('the focus stays with a thing that had it when it was pressed, and goes to none that had not', async () => {
    const { row, order } = list({ keys: true })
    const carry = async (id: string, from: number, to: number) => {
      pointer(row(id), 'pointerdown', from)
      pointer(window, 'pointermove', from + 10)
      pointer(window, 'pointermove', to)
      await nextTick()
      pointer(window, 'pointerup', to)
      await settle(1)
    }
    row('c').focus()
    await carry('c', 100, 5)
    expect([order(), document.activeElement?.id]).toEqual(['cabd', 'c'])
    // A piece that takes it out of the picture while it is in the hand: the browser drops the focus.
    pointer(row('c'), 'pointerdown', 20)
    pointer(window, 'pointermove', 30)
    row('c').blur()
    pointer(window, 'pointermove', 115)
    await nextTick()
    pointer(window, 'pointerup', 115)
    await settle(1)
    expect([order(), document.activeElement?.id]).toEqual(['abcd', 'c'])
    row('c').blur()
    await carry('d', 140, 5)
    expect([order(), document.activeElement]).toEqual(['dabc', document.body])
  })
  test('back at its place, or over nothing, it is no move', async () => {
    const { row, order, said } = list({ at: (_, y) => (y > 500 ? undefined : 2) })
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 100)
    pointer(window, 'pointermove', 600)
    await nextTick()
    expect([order(), ghosts()[0]!.style.opacity]).toEqual(['a(b)cd', '0.8'])
    pointer(window, 'pointerup', 600)
    await settle(1)
    expect([order(), dropped, said()]).toEqual(['abcd', [], 'Move of b cancelled'])
  })
  test('Escape puts it back, and closes nothing else', async () => {
    const { row, order } = list()
    let heard = 0
    const listen = (): void => void (heard += 1)
    document.addEventListener('keydown', listen)
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 140)
    key(document.body, 'Escape')
    document.removeEventListener('keydown', listen)
    await settle(1)
    expect([order(), heard, ghosts().length]).toEqual(['abcd', 0, 0])
    pointer(window, 'pointermove', 10)
    pointer(window, 'pointerup', 10)
    expect(dropped).toEqual([])
  })
  test('the release is no click on what lies under it; a press that did not move is one', async () => {
    const { row } = list()
    let clicks = 0
    view.root.addEventListener('click', () => (clicks += 1))
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 100)
    pointer(window, 'pointerup', 100)
    row('c').click()
    expect(clicks).toBe(0)
    await settle(1)
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointerup', 20)
    row('a').click()
    expect(clicks).toBe(1)
  })
  test('Escape with the button still down: letting go of it is no click either, the next press is one', async () => {
    const clicks: string[] = []
    const { row } = list({ inner: () => h('a', { href: '#x', onClick: (event: Event) => { event.preventDefault(); clicks.push('link') } }) })
    const link = row('b').querySelector('a')!
    pointer(link, 'pointerdown', 60)
    pointer(window, 'pointermove', 100)
    await nextTick()
    key(document.body, 'Escape')
    pointer(link, 'pointerup', 100)
    link.click()
    expect(clicks).toEqual([])
    await settle(1)
    pointer(link, 'pointerdown', 60)
    pointer(link, 'pointerup', 60)
    link.click()
    expect(clicks).toEqual(['link'])
  })
  test('controls in it keep their press; a link lets it be dragged, and the browser does not', () => {
    const { row, drag } = list({ inner: () => [h('input'), h('a', { href: '#' }, 'open')] })
    pointer(row('a').querySelector('input')!, 'pointerdown', 20)
    pointer(window, 'pointermove', 100)
    expect(drag.lift.value).toBeNull()
    pointer(window, 'pointerup', 100)
    pointer(row('a').querySelector('a')!, 'pointerdown', 20)
    const native = new Event('dragstart', { bubbles: true, cancelable: true })
    row('a').querySelector('a')!.dispatchEvent(native)
    pointer(window, 'pointermove', 100)
    expect([native.defaultPrevented, drag.lift.value?.ids]).toEqual([true, ['a']])
  })
  test('a thing may be a button itself, with a handle in it that is another thing', async () => {
    let bar!: ReturnType<typeof useDrag<number>>
    let end!: ReturnType<typeof useDrag<number>>
    const spots = { at: (x: number) => x, step: () => undefined, drop: ({ ids, spot }: { ids: readonly string[]; spot: number }) => { dropped.push([ids[0], spot]) }, name: (ids: readonly string[]) => ids.join(), where: String }
    view = mount(defineComponent(() => {
      bar = useDrag<number>({ from: () => 0, ...spots })
      end = useDrag<number>({ from: () => 0, ...spots, ghost: 'none' })
      return () => h('main', [h('button', { id: 'bar', ...bar.item('bar') }, [h('span', { id: 'end', ...end.item('end') })]), h(bar.Words), h(end.Words)])
    }))
    pointer(view.root.querySelector('#bar')!, 'pointerdown', 10)
    pointer(window, 'pointermove', 10, { clientX: 60 })
    expect([bar.lift.value?.ids, end.lift.value]).toEqual([['bar'], null])
    pointer(window, 'pointerup', 10, { clientX: 60 })
    await settle(1)
    pointer(view.root.querySelector('#end')!, 'pointerdown', 10)
    pointer(window, 'pointermove', 10, { clientX: 80 })
    expect([bar.lift.value, end.lift.value?.ids]).toEqual([null, ['end']])
    pointer(window, 'pointerup', 10, { clientX: 80 })
    await settle(1)
    expect(dropped).toEqual([['bar', 60], ['end', 80]])
  })

  test('the right button and a second finger do nothing; Ctrl is told', async () => {
    const { row, drag } = list()
    pointer(row('a'), 'pointerdown', 20, { button: 2 })
    pointer(row('a'), 'pointerdown', 20, { isPrimary: false })
    pointer(window, 'pointermove', 100)
    expect(drag.lift.value).toBeNull()
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 100, { ctrlKey: true })
    expect(drag.lift.value?.mod).toBe(true)
    key(document.body, 'Control', { ctrlKey: false })
    expect(drag.lift.value?.mod).toBe(false)
    pointer(window, 'pointermove', 105, { ctrlKey: true })
    // The browser takes away the second finger, not the one that holds it.
    pointer(window, 'pointercancel', 105, { pointerId: 2, isPrimary: false })
    pointer(window, 'pointerup', 105)
    expect(dropped).toEqual([['a', 2, true]])
  })
  test('48 px beside a list it is still meant, further away there is no place in it', async () => {
    const { row, order, drag } = list()
    view.root.querySelector('ul')!.getBoundingClientRect = () => rect(0, 0, 200, 160)
    pointer(row('b'), 'pointerdown', 60)
    const at = (clientX: number, y: number): number | undefined => { pointer(window, 'pointermove', y, { clientX }); return drag.lift.value?.spot }
    expect([at(240, 5), at(20, 200), at(260, 5), at(20, 220), at(-60, 5)]).toEqual([0, 3, undefined, undefined, undefined])
    pointer(window, 'pointerup', 5, { clientX: 500 })
    await settle(1)
    expect([order(), dropped]).toEqual(['abcd', []])
  })
  test('what scrolls away under a resting pointer changes the place, and so does the last px before the release', async () => {
    let under = 1
    const { row, drag } = list({ at: () => under })
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 60)
    under = 2
    window.dispatchEvent(new Event('scroll'))
    expect(drag.lift.value?.spot).toBe(2)
    under = 3
    pointer(window, 'pointerup', 61)
    expect(dropped).toEqual([['a', 3, false]])
  })
  test('held still it lands where it was shown, whatever a push has put under it since', async () => {
    let under = 2
    const { row } = list({ at: () => under })
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 60)
    under = 3
    pointer(window, 'pointerup', 60)
    expect(dropped).toEqual([['a', 2, false]])
  })
  test('a piece that throws leaves nothing in the hand', async () => {
    const reported: unknown[] = []
    const was = globalThis.reportError
    globalThis.reportError = (failure) => void reported.push(failure)
    const { row, drag, said } = list({ drop: () => { throw new Error('a mistake') } })
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 100)
    pointer(window, 'pointerup', 100)
    await settle(2)
    globalThis.reportError = was
    expect([drag.lift.value, ghosts().length, said(), reported.map(String)]).toEqual([null, 0, 'Could not move a; it is back in its place.', ['Error: a mistake']])
    expect(pointer(window, 'pointermove', 120).defaultPrevented).toBe(false)
  })
})

describe('by finger', () => {
  const touch = { pointerType: 'touch' }
  test('a rest of 400 ms lifts; moving before that scrolls', async () => {
    jest.useFakeTimers()
    const { row, drag } = list()
    pointer(row('b'), 'pointerdown', 60, touch)
    pointer(window, 'pointermove', 75, touch)
    jest.advanceTimersByTime(500)
    expect(drag.lift.value).toBeNull()
    const scroll = new Event('touchmove', { cancelable: true })
    window.dispatchEvent(scroll)
    expect(scroll.defaultPrevented).toBe(false)
    pointer(row('b'), 'pointerdown', 60, touch)
    pointer(window, 'pointermove', 63, touch)
    jest.advanceTimersByTime(400)
    expect(drag.lift.value?.ids).toEqual(['b'])
    const held = new Event('touchmove', { cancelable: true })
    window.dispatchEvent(held)
    expect(held.defaultPrevented).toBe(true)
  })
  test('Escape before the time is up ends the press', async () => {
    jest.useFakeTimers()
    const { row, drag } = list()
    pointer(row('b'), 'pointerdown', 60, touch)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    jest.advanceTimersByTime(500)
    expect(drag.lift.value).toBeNull()
  })
  test('on the grip it lifts at once, and takes over what a tap on another grip lifted', async () => {
    const { grip, drag } = list()
    grip('a').click()
    expect(drag.lift.value).toMatchObject({ ids: ['a'], by: 'keyboard' })
    pointer(grip('b'), 'pointerdown', 60, touch)
    pointer(window, 'pointermove', 70, touch)
    expect(drag.lift.value).toMatchObject({ ids: ['b'], by: 'pointer' })
  })
})

describe('at the edges', () => {
  // A finger rests in the margin beside a list that fills the width of a phone, and nothing lies under it there.
  test('the scroller of the lifted thing goes on a little past its edge, and not further away', async () => {
    const { row } = list()
    const scroller = view.root.querySelector('ul')!
    scroller.style.overflowX = 'auto'
    scroller.getBoundingClientRect = () => rect(0, 0, 200, 160)
    for (const [side, size] of [['scrollWidth', 600], ['clientWidth', 200]] as const) Object.defineProperty(scroller, side, { value: size })
    scroller.scrollTo = ((to: ScrollToOptions) => { scroller.scrollLeft = to.left! }) as typeof scroller.scrollTo
    const was = document.elementFromPoint
    document.elementFromPoint = () => document.body
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 60, { clientX: 300 })
    await new Promise((done) => setTimeout(done, 80))
    expect(scroller.scrollLeft).toBe(0)
    pointer(window, 'pointermove', 60, { clientX: 215 })
    await new Promise((done) => setTimeout(done, 80))
    expect(scroller.scrollLeft).toBeGreaterThan(0)
    pointer(window, 'pointerup', 60, { clientX: 215 })
    document.elementFromPoint = was
  })
  test('taken at the very edge it scrolls back there after it was away, not at once', async () => {
    const { row } = list()
    const scroller = view.root.querySelector('ul')!
    scroller.style.overflowX = 'auto'
    scroller.getBoundingClientRect = () => rect(0, 0, 200, 160)
    for (const [side, size] of [['scrollWidth', 600], ['clientWidth', 200]] as const) Object.defineProperty(scroller, side, { value: size })
    scroller.scrollTo = ((to: ScrollToOptions) => { scroller.scrollLeft = Math.max(0, to.left!) }) as typeof scroller.scrollTo
    scroller.scrollLeft = 300
    const was = document.elementFromPoint
    document.elementFromPoint = () => document.body
    pointer(row('b'), 'pointerdown', 60, { clientX: 3 })
    pointer(window, 'pointermove', 66, { clientX: 1 })
    await new Promise((done) => setTimeout(done, 80))
    expect(scroller.scrollLeft).toBe(300)
    pointer(window, 'pointermove', 66, { clientX: 100 })
    pointer(window, 'pointermove', 66, { clientX: 2 })
    await new Promise((done) => setTimeout(done, 80))
    expect(scroller.scrollLeft).toBeLessThan(300)
    pointer(window, 'pointerup', 66, { clientX: 2 })
    document.elementFromPoint = was
  })
})

describe('several at once', () => {
  test('go together as one, with their name at the pointer: a copy of one would cover the places of the others', async () => {
    const { row, order } = list({ along: () => ['a', 'c'] })
    pointer(row('c'), 'pointerdown', 100)
    pointer(window, 'pointermove', 110)
    await nextTick()
    // Two are left; it stands between them, where it was.
    expect([order(), ghosts()[0]!.dataset['dragGhost'], ghosts()[0]!.textContent]).toEqual(['(a)b(c)_d', 'label', 'c and a'])
    pointer(window, 'pointermove', 150)
    pointer(window, 'pointerup', 150)
    await settle(1)
    expect(dropped).toEqual([['ca', 2, false]])
  })
  test('go together by a menu, too', async () => {
    const { drag, order } = list({ along: (id) => (id === 'd' ? [] : ['a', 'c']) })
    drag.move('c', 2)
    await settle(1)
    drag.move('d', 0)
    await settle(1)
    expect([dropped, order()]).toEqual([[['ca', 2, false], ['d', 0, false]], 'dbca'])
  })
  test('what is held back stays, also when it is held back while it is in the hand', async () => {
    const closed = new Set(['d'])
    const { row, grip } = list({ along: () => ['b', 'c', 'd'], from: (id, ids) => (closed.has(id) ? undefined : inOrder(() => ['a', 'b', 'c', 'd']).from(id, ids)) })
    expect(grip('b').getAttribute('aria-label')).toContain('b and c')
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 5)
    await nextTick()
    closed.add('c')
    pointer(window, 'pointerup', 5)
    expect(dropped).toEqual([['b', 0, false]])
  })
  test('not moved, they stay, though others stand between them', async () => {
    const { row } = list({ along: () => ['a', 'c'] })
    pointer(row('c'), 'pointerdown', 100)
    pointer(window, 'pointermove', 90)
    pointer(window, 'pointerup', 90)
    expect(dropped).toEqual([])
  })
})

describe('what hangs at the pointer', () => {
  test('is a copy without the ids and names of the original', () => {
    const { row } = list({ inner: () => h('input', { type: 'radio', name: 'x', checked: true }) })
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 100)
    const copy = ghosts()[0]!
    expect([copy.dataset['dragGhost'], copy.getAttribute('aria-hidden'), copy.inert, copy.querySelectorAll('[id], [name], [data-drag-item]').length]).toEqual(['copy', 'true', true, 0])
    expect(row('a').querySelector('input')!.checked).toBe(true)
  })
  test('nothing shines through it: a row that only has a ground because the pointer is on it gets one of its own', () => {
    // jsdom knows no pointer: the ground of the row under it is told by where the row stands.
    const { row } = list()
    const style = document.head.appendChild(document.createElement('style'))
    style.textContent = '[data-drag-item="a"] { background-color: rgb(240, 240, 240) } '
    try {
      pointer(row('a'), 'pointerdown', 20)
      pointer(window, 'pointermove', 100)
      expect((ghosts()[0]!.firstElementChild as HTMLElement).style.background).toBe('var(--ui-raised)')
      pointer(window, 'pointerup', 100)
    } finally {
      style.remove()
    }
  })
  test('a row as wide as a phone stays in the window, wherever it was taken', () => {
    const { row } = list()
    const was = window.innerWidth
    window.innerWidth = 220
    pointer(row('a'), 'pointerdown', 20, { clientX: 190 })
    pointer(window, 'pointermove', 60, { clientX: 90 })
    expect(ghosts()[0]!.style.transform).toBe('translate(8px, 40px)')
    pointer(window, 'pointermove', 60, { clientX: 215 })
    expect(ghosts()[0]!.style.transform).toBe('translate(12px, 40px)')
    window.innerWidth = was
  })
  test('what it says changes with the place it is held over', async () => {
    let place = (): string => ''
    const { row, drag } = list({ inner: () => h('i', place()) })
    place = () => `at ${drag.lift.value?.spot}`
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 30)
    await nextTick()
    pointer(window, 'pointermove', 100)
    await nextTick()
    expect(ghosts()[0]!.querySelector('i')!.textContent).toBe('at 1')
  })
  test('or only the name, or nothing', () => {
    const { row } = list({ ghost: 'label', along: () => ['a', 'b'] })
    pointer(row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 100)
    expect(ghosts().map((ghost) => ghost.textContent)).toEqual(['a and b'])
    view.unmount()
    expect(ghosts()).toEqual([])
    const none = list({ ghost: 'none' })
    pointer(none.row('a'), 'pointerdown', 20)
    pointer(window, 'pointermove', 100)
    expect([none.drag.lift.value?.ids, ghosts().length]).toEqual([['a'], 0])
  })
  test('a name hangs on the other side where the window ends, and above a finger', () => {
    const sizes = ['offsetWidth', 'offsetHeight'].map((side) => [side, Object.getOwnPropertyDescriptor(HTMLElement.prototype, side)!] as const)
    for (const [side] of sizes) Object.defineProperty(HTMLElement.prototype, side, { configurable: true, get: () => (side === 'offsetWidth' ? 200 : 40) })
    const { row } = list({ ghost: 'label' })
    const [wide, high] = [window.innerWidth, window.innerHeight]
    const at = (clientX: number, y: number, init: PointerEventInit = {}): string => { pointer(window, 'pointermove', y, { clientX, ...init }); return ghosts()[0]!.style.transform }
    pointer(row('a'), 'pointerdown', 20)
    expect([at(100, 100), at(wide - 20, high - 10)]).toEqual(['translate(112px, 112px)', `translate(${wide - 232}px, ${high - 62}px)`])
    pointer(window, 'pointerup', 900)
    for (const ghost of ghosts()) ghost.remove()
    const touch = { pointerType: 'touch' }
    pointer(row('a').querySelector('[data-drag-grip]')!, 'pointerdown', 20, touch)
    expect([at(100, 300, touch), at(100, 30, touch)]).toEqual(['translate(124px, 236px)', 'translate(124px, 54px)'])
    pointer(window, 'pointerup', 900, touch)
    for (const [side, was] of sizes) Object.defineProperty(HTMLElement.prototype, side, was)
  })
})

describe('by keyboard', () => {
  test('Space lifts, arrows move it itself, Space puts it down; every step is said and the focus goes along', async () => {
    const { grip, order, said } = list()
    grip('b').focus()
    key(grip('b'), ' ')
    await settle(1)
    expect([said(), grip('b').getAttribute('aria-pressed')]).toEqual(['b lifted, place 2. Arrow keys move it, Space drops it, Escape cancels.', 'true'])
    key(grip('b'), 'ArrowDown')
    await settle(1)
    expect([order(), said(), document.activeElement === grip('b')]).toEqual(['acbd', 'place 3', true])
    key(grip('b'), 'End')
    await settle(1)
    key(grip('b'), ' ')
    await settle(1)
    expect([order(), said(), document.activeElement === grip('b')]).toEqual(['acdb', 'b moved to place 4', true])
  })
  test('Escape puts it back; so does leaving it', async () => {
    const { grip, order, said, drag } = list()
    for (const leave of [() => key(grip('a'), 'Escape'), () => document.getElementById('other')!.focus()]) {
      grip('a').focus()
      key(grip('a'), 'Enter')
      key(grip('a'), 'ArrowDown')
      await settle(1)
      expect(order()).toBe('bacd')
      leave()
      await settle(1)
      expect([order(), said(), drag.lift.value]).toEqual(['abcd', 'Move of a cancelled', null])
    }
    expect(document.activeElement!.id).toBe('other')
  })
  test('Shift with an arrow is told to the piece', () => {
    const told: [string, boolean][] = []
    const { row } = list({ keys: true, step: (name, _lift, shift) => { told.push([name, shift]); return 1 } })
    key(row('a'), ' ')
    key(row('a'), 'ArrowRight')
    key(row('a'), 'ArrowRight', { shiftKey: true })
    expect(told).toEqual([['ArrowRight', false], ['ArrowRight', true]])
  })

  test('a held Space does not lift and drop in turn, and the button is not pressed when it comes up', () => {
    const { grip, drag } = list()
    key(grip('a'), ' ')
    expect(key(grip('a'), ' ', { repeat: true }).defaultPrevented).toBe(true)
    expect(drag.lift.value?.ids).toEqual(['a'])
    const up = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true })
    grip('a').dispatchEvent(up)
    expect(up.defaultPrevented).toBe(true)
  })
  test('a button in a thing that is its own grip keeps its Space', () => {
    const { row, drag } = list({ keys: true, inner: () => h('button', { class: 'more' }) })
    const more = row('b').querySelector('.more')!
    expect(key(more, ' ').defaultPrevented).toBe(false)
    // A browser presses it when Space comes up.
    const up = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true })
    more.dispatchEvent(up)
    expect([up.defaultPrevented, drag.lift.value]).toEqual([false, null])
  })
  test('a thing that is its own grip opens with Enter and lifts with Space; other keys go through', () => {
    const { row, drag } = list({ keys: true })
    expect([key(row('a'), 'Enter').defaultPrevented, key(row('a'), 'ArrowDown').defaultPrevented, drag.lift.value]).toEqual([false, false, null])
    key(row('a'), ' ')
    expect([drag.lift.value?.ids, key(row('a'), 'ArrowDown').defaultPrevented, key(row('a'), 'x').defaultPrevented]).toEqual([['a'], true, false])
    key(row('a'), 'Enter')
    expect(dropped).toEqual([['a', 1, false]])
  })
})

describe('what the server says', () => {
  test('a refusal is said, whichever way it comes; what stands there already is no move', async () => {
    let answer: () => unknown = () => false
    const { grip, said } = list({ drop: () => answer() })
    const go = async (): Promise<string> => {
      grip('a').focus()
      key(grip('a'), ' ')
      key(grip('a'), 'ArrowDown')
      key(grip('a'), ' ')
      await settle(2)
      return said()
    }
    expect(await go()).toBe('Move of a cancelled')
    answer = () => Promise.resolve(false)
    expect(await go()).toBe('Could not move a; it is back in its place.')
    answer = () => Promise.reject(new Error('refused'))
    expect(await go()).toBe('Could not move a; it is back in its place.')
    answer = () => Promise.resolve()
    expect(await go()).toBe('a moved to place 2')
  })
  test('a refusal that comes after a later move of the same thing says nothing', async () => {
    const answers: (() => void)[] = []
    const { grip, said } = list({ drop: () => new Promise((yes, no) => answers.push(answers.length === 0 ? () => no(new Error('late')) : () => yes(true))) })
    for (let turn = 0; turn < 2; turn += 1) {
      grip('a').focus()
      key(grip('a'), ' ')
      key(grip('a'), 'ArrowDown')
      key(grip('a'), ' ')
      await settle(1)
    }
    answers[1]!()
    answers[0]!()
    await settle(2)
    expect(said()).toBe('a moved to place 2')
  })
  test('what goes into something else hands the focus to the next one, the last one to the one before', async () => {
    const gone: string[] = []
    const { grip, items } = list({ drop: ({ ids }) => { gone.push(...ids); items.value = items.value.filter((item) => !ids.includes(item.id)) } })
    const into = async (id: string): Promise<string | undefined> => {
      grip(id).focus()
      key(grip(id), ' ')
      key(grip(id), id === 'a' ? 'ArrowDown' : 'ArrowUp')
      key(grip(id), ' ')
      await settle(3)
      return document.activeElement?.closest('li')?.id
    }
    expect([await into('a'), await into('d')]).toEqual(['b', 'c'])
    expect(gone).toEqual(['a', 'd'])
  })
  test('the next one has the focus before the server has answered, and a refusal gives it back', async () => {
    const answers: ((went: boolean) => void)[] = []
    const { grip, items } = list({ drop: ({ ids }) => {
      const before = items.value
      items.value = before.filter((item) => !ids.includes(item.id))
      return new Promise((done) => answers.push((went) => { if (!went) items.value = before; done(went) }))
    } })
    const at = (): string | undefined => document.activeElement?.closest('li')?.id
    grip('b').focus()
    for (const press of [' ', 'ArrowDown', ' ']) key(grip('b'), press)
    await settle(1)
    expect(at()).toBe('c')
    answers[0]!(false)
    await settle(3)
    expect(at()).toBe('b')
  })
  test('lifted and not moved yet it goes on from where somebody else has put it', () => {
    const { grip, items, drag } = list()
    key(grip('b'), ' ')
    items.value = ['a', 'c', 'd', 'b'].map((id) => ({ id }))
    key(grip('b'), 'ArrowUp')
    expect(drag.lift.value?.spot).toBe(2)
  })
  test('the pointer has it: no key drops it or opens its menu', () => {
    const { grip, drag } = list()
    pointer(grip('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 150)
    key(grip('b'), ' ')
    expect([drag.lift.value?.by, dropped.length]).toEqual(['pointer', 0])
    pointer(window, 'pointerup', 150)
    expect(dropped.length).toBe(1)
  })
  test('a place is told with the key that makes it another move, also when it is dropped', () => {
    const told: boolean[] = []
    const { row } = list({ where: (spot, _ids, mod) => { told.push(mod); return `${spot}` } })
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 150, { ctrlKey: true })
    pointer(window, 'pointerup', 150, { ctrlKey: true })
    expect(told).toEqual([false, true])
  })
  test('the keys scroll to the element of the place where there is one', async () => {
    const seen: string[] = []
    const { grip } = list({ target: (spot) => ({ scrollIntoView: () => seen.push(`folder ${spot}`) }) as unknown as HTMLElement })
    key(grip('a'), ' ')
    key(grip('a'), 'ArrowDown')
    await settle(1)
    expect(seen).toEqual(['folder 1'])
  })
  test('what somebody else took away falls out of the hand', async () => {
    const { row, items, drag } = list()
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 100)
    items.value = items.value.filter((item) => item.id !== 'b')
    await settle(1)
    expect([drag.lift.value, ghosts().length]).toEqual([null, 0])
    pointer(window, 'pointerup', 100)
    expect(dropped).toEqual([])
  })
  test('what is on its way is still heard of, when another thing falls out of the hand', async () => {
    let refuse!: () => void
    const { row, items, grip, said } = list({ drop: () => new Promise((_, reject) => (refuse = () => reject(new Error('x')))) })
    key(grip('a'), ' ')
    key(grip('a'), 'ArrowDown')
    key(grip('a'), ' ')
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 100)
    items.value = items.value.filter((item) => item.id !== 'b')
    await settle(1)
    refuse()
    await settle(1)
    expect(said()).toBe('Could not move a; it is back in its place.')
  })
  test('stop forgets all, also an answer that comes later', async () => {
    let refuse!: () => void
    const { grip, said, drag } = list({ drop: () => new Promise((_, reject) => (refuse = () => reject(new Error('x')))) })
    key(grip('a'), ' ')
    key(grip('a'), 'ArrowDown')
    key(grip('a'), ' ')
    drag.stop()
    refuse()
    await settle(1)
    expect(said()).toBe('')
  })
})

test('move does the same without a drag, for a menu', async () => {
  const { drag, order, said, grip } = list()
  drag.move('a', 3)
  await settle(1)
  expect([order(), said(), document.activeElement === grip('a')]).toEqual(['bcda', 'a moved to place 4', true])
  drag.move('a', 3)
  await settle(1)
  expect([dropped.length, said()]).toEqual([1, 'Move of a cancelled'])
})

describe('while somebody else works', () => {
  test('what is in the hand and taken away is said by its name, and the next one has the focus', async () => {
    const { items, grip, said, drag } = list()
    grip('b').focus()
    key(grip('b'), ' ')
    items.value = items.value.filter(({ id }) => id !== 'b')
    await settle(2)
    expect([drag.lift.value, said(), document.activeElement === grip('c')]).toEqual([null, 'Somebody else has taken b away.', true])
  })
  test('one of a selection that is held back now is not counted any more, before it is let go', async () => {
    const closed = ref<string[]>([])
    const { row, drag, said } = list({ along: () => ['b', 'c'], from: (id, ids) => (closed.value.includes(id) ? undefined : inOrder(() => ['a', 'b', 'c', 'd']).from(id, ids)) })
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 5)
    await nextTick()
    expect(ghosts()[0]!.textContent).toBe('b and c')
    closed.value = ['c']
    await nextTick()
    expect([ghosts()[0]!.textContent, drag.lift.value?.ids]).toEqual(['b', ['b']])
    expect(said()).toContain('b lifted')
  })
  test('the copy says what the thing says now', async () => {
    const word = ref('10:55')
    const { row } = list({ inner: () => h('time', word.value) })
    pointer(row('b'), 'pointerdown', 60)
    pointer(window, 'pointermove', 105)
    await settle(1)
    expect(ghosts()[0]!.textContent).toContain('10:55')
    word.value = '11:15'
    await settle(1)
    expect(ghosts()[0]!.textContent).toContain('11:15')
  })
})

test('what is held back is not moved from a menu either', async () => {
  const { drag, said } = list({ from: (id) => (id === 'a' ? undefined : 0) })
  drag.move('a', 3)
  await settle(1)
  expect([dropped, said()]).toEqual([[], ''])
})

test('a grip with a press of its own opens it with a click or Enter, and lifts with Space', () => {
  let pressed = 0
  const { drag, grip } = list({ press: () => (pressed += 1) })
  expect(grip('a').hasAttribute('aria-pressed')).toBe(false)
  grip('a').click()
  expect([pressed, drag.lift.value]).toEqual([1, null])
  // Left alone, the browser makes a click of it.
  expect([key(grip('a'), 'Enter').defaultPrevented, drag.lift.value]).toEqual([false, null])
  key(grip('a'), ' ')
  expect(drag.lift.value?.ids).toEqual(['a'])
  // One that is lifted it puts down.
  expect([key(grip('a'), 'Enter').defaultPrevented, drag.lift.value]).toEqual([true, null])
})

test('beside each other from right to left the arrows and the places go that way', () => {
  const row = document.createElement('div')
  row.style.direction = 'rtl'
  const places = ['a', 'b', 'c'].map((id, at) => {
    const place = document.createElement('button')
    place.id = `rtl-${id}`
    place.getBoundingClientRect = () => rect(200 - at * 100, 0, 100, 40)
    row.append(place)
    return place
  })
  document.body.append(row)
  expect([290, 190, 60, 10].map((x) => indexAmong(places, x, 'x'))).toEqual([0, 1, 2, 3])
  const { step } = inOrder(() => ['a', 'b', 'c'], 'x')
  const lift: Lift<number> = { ids: ['b'], by: 'keyboard', spot: 1, moved: false, mod: false, size: { width: 0, height: 0 } }
  places[1]!.focus()
  expect([step('ArrowLeft', lift, false), step('ArrowRight', lift, false)]).toEqual([2, 0])
  row.remove()
})

describe('on its way to the server', () => {
  const sending = () => {
    const data = ref<Record<string, string>>({})
    let sent!: ReturnType<typeof useSent<string>>
    view = mount(defineComponent(() => { sent = useSent<string>(() => data.value, (id, place) => data.value[id] === place); return () => h('i') }))
    const refused: unknown[] = []
    const fell: unknown[] = []
    const send = (places: Record<string, string>) => {
      const answer = Promise.withResolvers<unknown>()
      sent.send(new Map(Object.entries(places)), answer.promise, (failure, ids) => { refused.push(failure); fell.push(ids) })
      return answer
    }
    return { data, refused, fell, send, places: () => Object.fromEntries(sent.places.value) }
  }
  test('it stands at its new place until the data says so, also when that comes after the answer', async () => {
    const { data, send, places } = sending()
    const answer = send({ a: 'there' })
    answer.resolve(undefined)
    await settle(1)
    // Somebody else moved something meanwhile: that is not yet the data it waits for.
    data.value = { b: 'here' }
    expect(places()).toEqual({ a: 'there' })
    data.value = { a: 'there' }
    expect(places()).toEqual({})
  })
  test('what gave way to it waits for its own word: a push brings one thing now and the other later', async () => {
    const { data, send, places } = sending()
    send({ a: 'there', b: 'pushed' }).resolve(undefined)
    await settle(1)
    data.value = { a: 'there' }
    expect(places()).toEqual({ b: 'pushed' })
    data.value = { a: 'there', b: 'pushed' }
    expect(places()).toEqual({})
  })
  test('the answer to a second move leaves the first one alone, and what was refused falls back', async () => {
    const { data, send, places, refused } = sending()
    const [first, second] = [send({ a: 'one', b: 'pushed' }), send({ c: 'two' })]
    data.value = { c: 'two' }
    second.resolve(undefined)
    await settle(1)
    expect(places()).toEqual({ a: 'one', b: 'pushed' })
    first.reject('no')
    await settle(1)
    expect([places(), refused]).toEqual([{}, ['no']])
  })
  test('refused, it falls back to where it was sent before, and not to what the data says', async () => {
    const { data, send, places, refused } = sending()
    data.value = { a: 'home' }
    const [first, second] = [send({ a: 'one' }), send({ a: 'two' })]
    // Accepted, but the data does not have it yet.
    first.resolve(undefined)
    await settle(1)
    expect(places()).toEqual({ a: 'two' })
    second.reject('no')
    await settle(1)
    expect([places(), refused]).toEqual([{ a: 'one' }, ['no']])
    data.value = { a: 'one' }
    expect(places()).toEqual({})
  })
  test('one that went is newer than all before it: a slow answer of the first brings nothing back', async () => {
    const { data, send, places } = sending()
    const [first, second] = [send({ a: 'one' }), send({ a: 'two' })]
    second.resolve(undefined)
    await settle(1)
    data.value = { a: 'two' }
    expect(places()).toEqual({})
    first.resolve(undefined)
    await settle(1)
    expect(places()).toEqual({})
  })
  test('what went along and fell back is told, also when the first was moved again', async () => {
    const { send, places, refused, fell } = sending()
    const first = send({ a: 'one', b: 'pushed' })
    send({ a: 'two' })
    first.reject('no')
    await settle(1)
    expect([places(), refused, fell]).toEqual([{ a: 'two' }, ['no'], [['b']]])
  })
  test('a late no to a move that was followed by another says nothing', async () => {
    const { send, places, refused } = sending()
    const first = send({ a: 'one' })
    send({ a: 'two' })
    first.reject('no')
    await settle(1)
    expect([places(), refused]).toEqual([{ a: 'two' }, []])
  })
})

test('nothing listens on after the piece went, even in the middle of a drag', async () => {
  const { row } = list()
  pointer(row('a'), 'pointerdown', 20)
  pointer(window, 'pointermove', 100)
  view.unmount()
  const after = pointer(window, 'pointermove', 120)
  expect([after.defaultPrevented, ghosts().length]).toEqual([false, 0])
})

test('the place among sliding rows is where they will rest', () => {
  const rows = [0, 1, 2].map((at) => {
    const row = document.createElement('div')
    document.body.append(row)
    // The second is on its way down from 40 px above its place.
    if (at === 1) row.style.transform = 'matrix(1, 0, 0, 1, 0, -40)'
    row.getBoundingClientRect = () => rect(0, at * 40 - (at === 1 ? 40 : 0), 100, 40)
    return row
  })
  expect([10, 50, 70, 200].map((y) => indexAmong(rows, y))).toEqual([0, 1, 2, 3])
  for (const row of rows) row.remove()
})

test('a list with something lifted: a gap and an unseen original by pointer, the thing itself by keyboard', () => {
  const items = ['a', 'b', 'c'].map((id) => ({ id }))
  const draw = (lift: Pick<Lift<number>, 'ids' | 'by'> | null, index?: number, from = items): string =>
    withGap(from, lift, index, items.filter((item) => lift?.ids.includes(item.id))).map((entry) => (entry.kind === 'gap' ? '_' : entry.hidden ? `(${entry.item.id})` : entry.item.id)).join('')
  expect(draw(null)).toBe('abc')
  expect([draw({ ids: ['b'], by: 'pointer' }, 2), draw({ ids: ['b'], by: 'pointer' }, 0), draw({ ids: ['b'], by: 'pointer' })]).toEqual(['a(b)c_', '_a(b)c', 'a(b)c'])
  expect([draw({ ids: ['b'], by: 'keyboard' }, 2), draw({ ids: ['b'], by: 'keyboard' }, 0, []), draw({ ids: ['a', 'c'], by: 'keyboard' }, 1)]).toEqual(['acb', 'b', 'bac'])
})

test('the keys of moving stand in the list of the keys while something can be moved, with the letters of the piece', async () => {
  const moves = ref(true)
  view = mount(defineComponent(() => {
    useDragKeys(() => 'Board', () => moves.value, () => [{ keys: 'p', label: 'Plan' }])
    return () => h('div')
  }))
  const listed = (): unknown => shortcuts.value.filter(({ group }) => group === 'Board').map((group) => group.shortcuts.map(({ keys }) => keys))
  expect(listed()).toEqual([['space', ['arrowleft', 'arrowup', 'arrowdown', 'arrowright'], 'escape', 'p']])
  // Only said: the thing in the focus hears them.
  expect(key(document.body, ' ').defaultPrevented).toBe(false)
  moves.value = false
  await nextTick()
  expect(listed()).toEqual([['p']])
})

test('the places have to agree in their type', () => {
  // @ts-expect-error a day is no index
  const wrong: DragOptions<number> = { from: () => 1, at: () => '2027-01-04', step: () => 1, drop: () => undefined, name: () => '', where: () => '' }
  expect(wrong.at(0, 0, null as never, () => null)).toBe('2027-01-04' as never)
})
