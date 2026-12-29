// rows: which change is a change of the same list, who travels and who only makes room, what hangs in the
// page while a row fades, and that the row being read stays where it is. How it moves is a browser check.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, onUpdated, ref, withDirectives, type Ref } from 'vue'
import { mount } from '../scripts/test/mount'
import { follows, reveal, roomOf, travellers, useMark, useRows, vWithin } from './rows'

const letters = [...'abcdefghij']

test('a list follows from another when at least half of the longer one is in both', () => {
  expect(follows(letters, letters.slice(1))).toBe(true)
  expect(follows(letters, [...letters, ...'klmnopqrst'])).toBe(true)
  expect(follows(letters, letters.slice(0, 4))).toBe(false)
  expect(follows([], letters)).toBe(false)
  expect(follows(letters, [])).toBe(false)
})

test('the one that jumped travels, those that made room do not', () => {
  expect([...travellers(letters, [...'bcdeafghij'])]).toEqual(['a'])
  expect([...travellers(letters, letters.slice(1))]).toEqual([])
  expect([...travellers(letters, ['new', ...letters])]).toEqual([])
  expect([...travellers(['a', 'b'], ['b', 'a'])]).toEqual(['b', 'a'])
})

// ---- with a layout: each row 50 px high, in a box of 200 px that scrolls ----
const rect = Element.prototype.getBoundingClientRect
afterEach(() => { Element.prototype.getBoundingClientRect = rect })
function layOut(): void {
  Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
    const box = this.closest('[data-box]')
    const shift = box && this !== box ? -box.scrollTop : 0
    const nth = this.hasAttribute('data-row') ? [...box!.querySelectorAll('[data-row]')].indexOf(this) : 0
    const height = this === box ? 200 : 50
    const top = shift + nth * 50
    return { left: 0, top, width: 300, height, right: 300, bottom: top + height } as DOMRect
  }
}
function list(ids: Ref<string[]>, of: Ref<string> | null = ref('')) {
  const view = mount(defineComponent(() => {
    const root = ref<HTMLElement | null>(null)
    useRows(root, { ids: () => ids.value, of: of ? () => of.value : undefined })
    return () => h('div', { 'data-box': '', style: 'overflow-y: auto' }, h('div', { ref: root }, ids.value.map((id) => h('p', { key: id, 'data-row': id }, id))))
  }))
  return { box: view.root.querySelector<HTMLElement>('[data-box]')!, row: (id: string) => view.root.querySelector<HTMLElement>(`[data-row="${id}"]`)! }
}

test('a row that is gone leaves a picture nobody can press or find, and it goes', async () => {
  layOut()
  const ids = ref([...letters])
  const { box } = list(ids)
  // jsdom has no motion, so the picture is gone a moment later; it is caught when it is put in.
  let ghost!: HTMLElement
  const { append } = Element.prototype
  Element.prototype.append = function (this: Element, ...nodes: (Node | string)[]) { ghost = nodes[0] as HTMLElement; append.call(this, ...nodes) }
  ids.value = letters.filter((id) => id !== 'c')
  await nextTick()
  Element.prototype.append = append
  expect(ghost.textContent).toBe('c')
  expect(ghost.inert).toBe(true)
  expect(ghost.hasAttribute('data-row')).toBe(false)
  // Its own place, whatever the class of a row says about it.
  expect([ghost.style.position, ghost.style.top]).toEqual(['absolute', '100px'])
  await new Promise((resolve) => setTimeout(resolve, 5))
  expect(box.querySelector('.ui-list-leave-active')).toBeNull()
})

test('the cells of a row that is gone keep their columns, which were those of the list', async () => {
  const ids = ref(['a', 'b', 'c'])
  Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
    const row = this.closest('[data-row]')
    const top = row ? [...row.parentElement!.children].indexOf(row) * 50 : 0
    const [left, width] = this.tagName === 'B' ? [16, 200] : this.tagName === 'I' ? [216, 68] : [0, 300]
    return { left, top, width, height: row ? 50 : 200, right: left + width, bottom: top + 50 } as DOMRect
  }
  mount(defineComponent(() => {
    const root = ref<HTMLElement | null>(null)
    useRows(root, { ids: () => ids.value, of: () => '' })
    return () => h('div', { ref: root }, ids.value.map((id) => h('p', { key: id, 'data-row': id, style: 'display: grid' }, [h('b', id), h('i', 'Confirm')])))
  }))
  let ghost!: HTMLElement
  const { append } = Element.prototype
  Element.prototype.append = function (this: Element, ...nodes: (Node | string)[]) { ghost = nodes[0] as HTMLElement; append.call(this, ...nodes) }
  ids.value = ['a', 'c']
  await nextTick()
  Element.prototype.append = append
  expect([...ghost.children].map((cell) => { const { position, left, top, width } = (cell as HTMLElement).style; return [position, left, top, width] })).toEqual([['absolute', '16px', '0px', '200px'], ['absolute', '216px', '0px', '68px']])
})

test('what comes above the row being read moves the scroll, not the row', async () => {
  layOut()
  const ids = ref([...letters])
  const { box, row } = list(ids)
  box.scrollTop = 150
  const before = row('d').getBoundingClientRect().top
  ids.value = ['new', ...letters]
  await nextTick()
  expect(box.scrollTop).toBe(200)
  expect(row('d').getBoundingClientRect().top).toBe(before)
  // At the top there is nothing to hold: the new one is seen.
  box.scrollTop = 0
  ids.value = ['newer', 'new', ...letters]
  await nextTick()
  expect(box.scrollTop).toBe(0)
})

test('a new row begins unseen, before it is given the time for its way, and comes after the one that leaves its place', async () => {
  layOut()
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
  // The page is laid out once between where they start and the time they are given.
  const start = async (now: string[]): Promise<unknown[]> => {
    const ids = ref(['a', 'b', 'c'])
    const { row } = list(ids)
    let seen: unknown[] = []
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => { seen = [row('new').className, 'follows' in row('new').dataset]; return 0 } })
    ids.value = now
    await nextTick()
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height)
    return seen
  }
  expect(await start(['new', 'a', 'b', 'c'])).toEqual(['ui-list-enter-from', true])
  // Below the last one nobody stood.
  expect(await start(['a', 'b', 'c', 'new'])).toEqual(['ui-list-enter-from', false])
})

test('a group that folds is no other list, however many rows are in it: it stays where it was scrolled to', async () => {
  layOut()
  const open = ref(true)
  const view = mount(defineComponent(() => {
    const root = ref<HTMLElement | null>(null)
    const ids = () => (open.value ? ['head', ...letters, 'last'] : ['head', 'last'])
    useRows(root, { ids, folded: () => (open.value ? [] : letters) })
    return () => h('div', { 'data-box': '', style: 'overflow-y: auto' }, h('div', { ref: root }, ids().map((id) => h('p', { key: id, 'data-row': id }, id))))
  }))
  const box = view.root.querySelector<HTMLElement>('[data-box]')!
  box.scrollTop = 20
  open.value = false
  await nextTick()
  expect(box.scrollTop).toBe(20)
})

test('another list begins at its top and nothing in it moves', async () => {
  layOut()
  const ids = ref([...letters])
  const of = ref('all')
  const { box } = list(ids, of)
  box.scrollTop = 150
  of.value = 'open'
  ids.value = letters.slice(1)
  await nextTick()
  expect(box.scrollTop).toBe(0)
  expect(box.querySelector('.ui-list-leave-active, .ui-list-move')).toBeNull()
})

test('without a name it is another list when fewer than half stayed; more rows under the old ones are the same', async () => {
  layOut()
  const ids = ref([...letters])
  const { box } = list(ids, null)
  box.scrollTop = 150
  ids.value = [...letters, ...[...'klmnopqrstuvwxyz']]
  await nextTick()
  expect(box.scrollTop).toBe(150)
  ids.value = [...'klm', 'new']
  await nextTick()
  expect(box.scrollTop).toBe(0)
})

test('a row below or above the box is scrolled in, just as far as needed', () => {
  layOut()
  const { box, row } = list(ref([...letters]))
  reveal(row('f'))
  expect(box.scrollTop).toBe(100)
  reveal(row('d'))
  expect(box.scrollTop).toBe(100)
  reveal(row('a'))
  expect(box.scrollTop).toBe(0)
})

test('the mark is ahead of the model while a key is held; the model has it before anything else is pressed, and what the page answers does not pull it back', async () => {
  const current = ref<string | null | undefined>('a')
  const foreign: unknown[] = []
  let to: ReturnType<typeof useMark> | undefined
  mount(defineComponent({ setup() { to = useMark(current, (id) => foreign.push(id)); return () => null } }))
  const { marked, mark } = to!
  const pair = () => [marked.value, current.value]
  mark('b', true)
  expect(pair()).toEqual(['b', 'a'])
  window.dispatchEvent(new PointerEvent('pointerdown'))
  expect(pair()).toEqual(['b', 'b'])
  mark('c', true); await nextTick()
  expect(pair()).toEqual(['c', 'b'])
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', repeat: true }))
  expect(pair()).toEqual(['c', 'b'])
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }))
  expect(pair()).toEqual(['c', 'c'])
  mark('d', true)
  current.value = 'z'; await nextTick()
  expect([pair(), foreign]).toEqual([['z', 'z'], ['z']])
  mark('e', true)
  await new Promise((resolve) => setTimeout(resolve, 180))
  expect(pair()).toEqual(['e', 'e'])
})

test('v-within: while Vue measures the rows the list stands where it stood, and afterwards where it stands', async () => {
  const at = ref(80)
  let measured: string | undefined
  Element.prototype.getBoundingClientRect = () => ({ left: 0, top: Number(document.querySelector('ul')!.dataset['at']) }) as DOMRect
  const { root } = mount(defineComponent(() => {
    onUpdated(() => { measured = root.querySelector('ul')!.style.transform })
    return () => withDirectives(h('ul', { 'data-at': at.value }), [[vWithin]])
  }))
  at.value = 150
  await nextTick()
  expect([measured, root.querySelector('ul')!.style.transform]).toEqual(['translate(0px, -70px)', ''])
})

/** An engine that moves things by script: what it was asked for, and how high the element is that asks. */
function moving(element: HTMLElement, height: () => number): Keyframe[][] {
  const asked: Keyframe[][] = []
  for (const [token, value] of [['--ui-motion', '1'], ['--ui-duration', '200ms']] as const) element.style.setProperty(token, value)
  Object.assign(element, { animate: (frames: Keyframe[]) => { asked.push(frames); return { cancel: () => undefined } }, getBoundingClientRect: () => ({ left: 0, top: 0, height: height() }) as DOMRect })
  return asked
}

test('what stands under a list goes with its rows: from the height it had to the one it has', () => {
  const box = document.body.appendChild(document.createElement('div'))
  let high = 200
  const asked = moving(box, () => high)
  const down = roomOf(box)
  high = 150
  down()
  expect(asked.splice(0).map((frames) => frames.map(({ height }) => height))).toEqual([['200px', '150px']])
  // As high as before: nothing below moves.
  roomOf(box)()
  expect(asked).toEqual([])
  box.remove()
})

test('v-within="false": the rows are there at once, and so is what stands under them', async () => {
  const [rows, slides] = [ref(4), ref(true)]
  const { root } = mount(defineComponent(() => () => withDirectives(h('ul', { 'data-rows': rows.value }), [[vWithin, slides.value]])))
  const list = root.querySelector('ul')!
  const asked = moving(list, () => Number(list.dataset['rows']) * 50)
  rows.value = 3
  await nextTick()
  await nextTick()
  expect(asked.splice(0).map((frames) => frames.map(({ height }) => height))).toEqual([['200px', '150px']])
  slides.value = false
  rows.value = 2
  await nextTick()
  await nextTick()
  expect(asked).toEqual([])
})
