// drag: when a press becomes a drag, what falls where, the keys, the focus, and what is said. Boxes are
// given by hand: jsdom draws nothing. How it feels and scrolls was measured in browsers.
import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { key, mount, settle, type Mounted } from '../scripts/test/mount'
import { indexAmong, inOrder, useDrag, withGap, type DragOptions, type Lift } from './drag'

let view: Mounted
let dropped: unknown[] = []
beforeEach(() => { dropped = [] })

const rowHeight = 40
const rect = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON: () => null })
/** A list of rows of 40 px, drawn as a consumer would. */
function list(options: Partial<DragOptions<number>> & { keys?: boolean; inner?: () => unknown } = {}) {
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
          entry.item.id, options.inner?.() as never, options.keys ? undefined : h('button', { type: 'button', ...drag.grip(entry.item.id) }),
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
    expect([order(), ghosts()[0]!.style.opacity]).toEqual(['a(b)cd', '0.6'])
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
    pointer(window, 'pointerup', 105)
    expect(dropped).toEqual([['a', 2, true]])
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
})

describe('several at once', () => {
  test('go together as one, with their number at the pointer', async () => {
    const { row, order } = list({ along: () => ['a', 'c'] })
    pointer(row('c'), 'pointerdown', 100)
    pointer(window, 'pointermove', 110)
    await nextTick()
    // Two are left; it stands between them, where it was.
    expect([order(), ghosts()[0]!.lastElementChild!.textContent]).toEqual(['(a)b(c)_d', '2'])
    pointer(window, 'pointermove', 150)
    pointer(window, 'pointerup', 150)
    await settle(1)
    expect(dropped).toEqual([['ca', 2, false]])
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
    expect([copy.dataset['dragGhost'], copy.getAttribute('aria-hidden'), copy.querySelectorAll('[id], [name], [data-drag-item]').length]).toEqual(['copy', 'true', 0])
    expect(row('a').querySelector('input')!.checked).toBe(true)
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

test('the places have to agree in their type', () => {
  // @ts-expect-error a day is no index
  const wrong: DragOptions<number> = { from: () => 1, at: () => '2027-01-04', step: () => 1, drop: () => undefined, name: () => '', where: () => '' }
  expect(wrong.at(0, 0, null as never, () => null)).toBe('2027-01-04' as never)
})
