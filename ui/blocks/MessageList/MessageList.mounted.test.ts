// MessageList mounted (D69). jsdom lays nothing out: `layout` gives the list its measures by hand and
// the harness's ResizeObserver reports them, as the browser does before it paints. That the line does
// not move on a real screen is measured in Chromium (the card, "Gotchas").
import { afterEach, expect, jest, onTestFinished, spyOn, test } from 'bun:test'
import { Comment, h, nextTick, reactive, shallowRef, type Component } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { TestResizeObserver } from '../../../scripts/test/resize'
import MessageList from './MessageList.vue'
import type { ListMessage } from './rows'
import { spokenText } from './said'

const names: Record<string, string> = { ines: 'Ines Halvorsen', bo: 'Bo Li' }
const say = (id: string, from: string, more: Partial<ListMessage> = {}): ListMessage => ({ id, from, at: `2027-01-19T08:${id.replace(/\D/g, '').padStart(2, '0')}:00`, text: `text ${id}`, ...more })

/** The measures `layout` put in, taken out after every test. */
let measured: { mockRestore: () => void } | undefined
afterEach(() => {
  TestResizeObserver.last = undefined
  measured?.mockRestore()
  measured = undefined
  jest.useRealTimers()
})

async function mountList(first: ListMessage[], more: Record<string, unknown> = {}, slots: Record<string, (scope: never) => unknown> = {}) {
  const list = shallowRef(first)
  const props = shallowRef(more)
  const heard: [string, unknown?][] = []
  const listen = Object.fromEntries(['older', 'read', 'seen', 'retry', 'reload', 'leave'].map((name) => [`on${name[0]!.toUpperCase()}${name.slice(1)}`, (value: unknown) => heard.push(value === undefined ? [name] : [name, value])]))
  const view = mount(MessageList as Component, () => ({ messages: list.value, authorOf: (id: string) => ({ name: names[id] ?? id }), label: 'Messages', me: 'ines', ...listen, ...props.value }), slots)
  await settle()
  return { view, list, props, heard }
}

const box = (view: Mounted) => view.root.querySelector<HTMLElement>('[role="log"]')!
const row = (view: Mounted, id: string) => view.root.querySelector<HTMLElement>(`[data-message="${id}"]`)!
const region = (view: Mounted) => view.root.querySelector('[aria-live="polite"]')!
const jump = (view: Mounted) => view.root.querySelector<HTMLButtonElement>('.ui-messages__jump')

/** Every row is 100 high in a box of 400; `above` puts height before a row. */
function layout(view: Mounted, high = 400) {
  const element = box(view)
  let top = 0
  const above = new Map<string, number>()
  const room = () => Number.parseFloat((element.firstElementChild as HTMLElement).style.minHeight) || 0
  const height = () => Math.max(room(), [...element.querySelectorAll<HTMLElement>('[data-message]')].reduce((sum, item) => sum + 100 + (above.get(item.dataset['message']!) ?? 0), 0))
  const offset = (wanted: Element) => {
    let sum = 0
    for (const item of element.querySelectorAll<HTMLElement>('[data-message]')) {
      sum += above.get(item.dataset['message']!) ?? 0
      if (item === wanted) return sum
      sum += 100
    }
    return 0
  }
  const rect = (from: number, high: number) => ({ top: from, bottom: from + high, height: high, left: 0, right: 0, width: 0, x: 0, y: from, toJSON: () => '' }) as DOMRect
  measured = spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.getAttribute('data-message') === null ? rect(0, this === element ? high : 0) : rect(offset(this) - top, 100)
  })
  Object.defineProperties(element, {
    clientHeight: { get: () => high },
    scrollHeight: { get: () => Math.max(high, height()) },
    scrollTop: { get: () => top, set: (to: number) => { top = Math.max(0, Math.min(to, Math.max(high, height()) - high)) } },
    scrollTo: { value: (to: ScrollToOptions) => { element.scrollTop = to.top! } },
  })
  const place = (id: string) => offset(row(view, id)) - top
  return {
    above, place,
    get top() { return top },
    /** The place is another one; the browser tells once per frame. */
    scroll(to: number) { element.scrollTop = to; element.dispatchEvent(new Event('scroll')) },
    /** The reader's own way there. */
    wheel(to: number) { element.dispatchEvent(new Event('wheel')); element.scrollTop = to; element.dispatchEvent(new Event('scroll')) },
    /** The browser laid out and tells the observer, then the scroll the list made. */
    report() { TestResizeObserver.last?.report(); element.dispatchEvent(new Event('scroll')) },
  }
}
const many = (from: number, count: number) => Array.from({ length: count }, (_, index) => say(`m${from + index}`, 'bo'))

test('a reader further up keeps the line, whatever arrives below, loads above or grows, and hears how many came', async () => {
  const { view, list } = await mountList(many(20, 20))
  const screen = layout(view)
  screen.scroll(730) // m27 stands 30 above the edge
  expect(screen.place('m27')).toBe(-30)

  list.value = [...list.value, ...many(40, 2)]
  await settle()
  screen.report()
  expect(screen.place('m27')).toBe(-30)
  expect(jump(view)?.textContent).toContain('2 new messages')

  list.value = [...many(10, 10), ...list.value]
  await settle()
  screen.report()
  expect(screen.top).toBe(1730)
  expect(screen.place('m27')).toBe(-30)

  screen.above.set('m22', 260) // a picture that loads further up
  screen.report()
  expect(screen.place('m27')).toBe(-30)

  screen.above.set('m24', 40) // it grows on, and the reader scrolls before the browser has told
  screen.scroll(screen.top + 25)
  screen.report()
  expect(screen.place('m27')).toBe(-55)

  screen.scroll(0) // the browser itself holds nothing at the very top
  list.value = [...many(1, 9), ...list.value]
  await settle()
  screen.report()
  expect(screen.place('m10')).toBe(0)
})

test('a reader at the end goes along, also when something there gets shorter, 1 px up gets away, and what is their own always shows', async () => {
  const { view, list } = await mountList(many(20, 20))
  const screen = layout(view)
  jest.useFakeTimers()
  // The clock goes with the frames, as the one that Bun 1.5 puts into its fake timers does.
  let time = 0
  const clock = spyOn(performance, 'now').mockImplementation(() => time)
  const frames = async (count: number) => { for (let frame = 0; frame < count; frame++) { time += 16; jest.advanceTimersByTime(16); await Promise.resolve() } }
  try {
    screen.report()
    screen.scroll(1600)
    list.value = [...list.value, say('m40', 'bo')]
    await nextTick(); await nextTick()
    screen.report()
    await frames(3)
    expect(screen.top).toBeGreaterThan(1600) // it glides,
    expect(screen.top).toBeLessThan(1700)
    await frames(60)
    expect(screen.top).toBe(1700) // and arrives
    expect(jump(view)).toBeNull()

    screen.above.set('m39', 60) // a question with its Buttons
    screen.report()
    await frames(60)
    expect(screen.top).toBe(1760)
    screen.above.delete('m39') // gives way to the answer, which stands further up, too
    screen.above.set('m30', 20)
    screen.scroll(1700) // the browser moved it up before it told
    screen.report()
    await frames(60)
    expect(screen.top).toBe(1720)
    screen.above.delete('m30')
    screen.report()
    screen.scroll(1700)
    await frames(60)

    screen.wheel(1699)
    list.value = [...list.value, say('m41', 'bo')]
    await nextTick(); await nextTick()
    screen.report()
    await frames(60)
    expect(screen.top).toBe(1699)
    expect(jump(view)?.textContent).toContain('1 new message')

    list.value = [...list.value, say('m42', 'ines')]
    await nextTick(); await nextTick()
    screen.report()
    await frames(2)
    expect(screen.top).toBeGreaterThan(1699) // what one sends oneself takes the same way
    expect(screen.top).toBeLessThan(1900)
    await frames(60)
    expect(screen.top).toBe(1900)
    expect(jump(view) === null).toBe(true)
  } finally {
    clock.mockRestore()
  }
})

test('a list that becomes shorter leaves the reader at its end, though the browser moved them up', async () => {
  const { view, list } = await mountList(many(1, 20))
  const screen = layout(view)
  screen.report()
  screen.scroll(1600)
  screen.above.set('m3', 200)
  screen.report()
  screen.scroll(1800)
  screen.above.delete('m3') // a wider box, say: the lines break elsewhere
  screen.scroll(1600)
  screen.above.set('m19', 90) // and once more before the browser has told
  screen.report()
  list.value = [...list.value, say('m21', 'bo')]
  await settle()
  expect(jump(view)).toBeNull()
})

test('what is answered at the end gets shorter under itself: nothing above it moves, and the next message comes into the room it left', async () => {
  const { view, list } = await mountList(many(1, 20))
  const screen = layout(view)
  screen.above.set('m20', 60) // a question with its Buttons
  screen.report()
  screen.scroll(1660)
  screen.report()
  expect(screen.place('m18')).toBe(40)
  box(view).dispatchEvent(new Event('pointerdown'))
  screen.above.set('m2', 46) // where it was asked it says so, too
  screen.above.set('m20', 20)
  screen.report()
  expect(screen.place('m18')).toBe(40)
  screen.report() // and stays there, whatever else asks
  expect(screen.place('m18')).toBe(40)
  list.value = [...list.value, say('m21', 'bo')]
  await settle()
  screen.report()
  await new Promise((resolve) => setTimeout(resolve, 500))
  expect(screen.place('m21')).toBe(300)
  expect(jump(view)).toBeNull()
})

test('the room under what was answered goes as the reader goes up', async () => {
  const { view } = await mountList(many(1, 20))
  const screen = layout(view)
  screen.above.set('m20', 60)
  screen.report()
  screen.scroll(1660)
  screen.report()
  box(view).dispatchEvent(new Event('pointerdown'))
  screen.above.delete('m20')
  screen.report()
  expect(screen.top).toBe(1660)
  screen.wheel(1500)
  screen.scroll(1660) // as far as it goes
  expect(screen.top).toBe(1600)
})

test('a list that is shorter for a moment, before the room below is made again, moves nobody', async () => {
  const { view } = await mountList(many(1, 20))
  const screen = layout(view)
  screen.report()
  screen.scroll(1600)
  box(view).scrollTop = 1571 // the browser, while it laid the list out; its event comes with the next frame
  screen.report()
  expect(screen.top).toBe(1600)
})

test('what gives way to a question of one\'s own, and moves the place up with it, does not leave the reader behind', async () => {
  const { view, list } = await mountList(many(1, 20), { variant: 'turns' })
  const screen = layout(view)
  screen.above.set('m20', 50) // answers to choose from, at the end
  screen.report()
  screen.scroll(1650)
  screen.above.delete('m20') // one was pressed: they go,
  box(view).scrollTop = 1600 // the browser moves the place up before it tells,
  list.value = [...list.value, say('m21', 'ines')] // and the question stands there
  await nextTick(); await nextTick()
  box(view).dispatchEvent(new Event('scroll'))
  list.value = [...list.value, say('m22', 'bo')]
  await settle()
  expect(jump(view)).toBeNull()
})

test('a question is read from the top: an answer longer than the list goes on below, and an arrow leads there', async () => {
  const { view, list } = await mountList(many(1, 6), { variant: 'turns' })
  const screen = layout(view)
  screen.report()
  list.value = [...list.value, say('m7', 'ines')]
  await settle()
  await new Promise((resolve) => setTimeout(resolve, 700)) // it glides there
  expect(screen.place('m7')).toBe(0)
  list.value = [...list.value, say('m8', 'bo', { streaming: true })]
  await settle()
  screen.report()
  expect(screen.place('m7')).toBe(0)
  expect(jump(view)).toBeNull()
  screen.above.set('m8', 500) // the text grows
  screen.report()
  await settle()
  expect(screen.place('m7')).toBe(0)
  expect(jump(view)?.textContent).toBe('Jump to latest')
  jump(view)?.click()
  await settle()
  expect(screen.place('m8')).toBe(300)
})

test('Safari puts the place back to where the end was before, a moment after the list grew: that is no reader, one with a wheel is', async () => {
  const { view, list } = await mountList(many(1, 20))
  const screen = layout(view)
  screen.report()
  screen.scroll(1600)
  screen.above.set('m20', 3)
  screen.report()
  screen.scroll(1602)
  screen.scroll(1600)
  expect(screen.top).toBe(1602)
  list.value = [...list.value, say('m21', 'bo')]
  await settle()
  expect(jump(view)).toBeNull()

  screen.report()
  screen.wheel(screen.top - 2)
  list.value = [...list.value, say('m22', 'bo')]
  await settle()
  expect(jump(view)?.textContent).toContain('1 new message')
})

test('one stop of the Tab key: the arrows walk, Tab goes through one message and on past the list', async () => {
  const slots = { extras: () => [button('Answer')], actions: () => [button('Later')] }
  const { view, heard } = await mountList(many(1, 3), { newFrom: 'm3' }, slots as never)
  const stops = () => [...view.root.querySelectorAll('[data-message][tabindex="0"]')].map((element) => (element as HTMLElement).dataset['message'])
  expect(stops()).toEqual(['m3'])
  row(view, 'm3').focus()
  await settle()
  key(row(view, 'm3'), 'ArrowDown') // the end is the end
  key(row(view, 'm3'), 'ArrowUp')
  await settle()
  expect(document.activeElement).toBe(row(view, 'm2'))
  expect(stops()).toEqual(['m2'])
  key(row(view, 'm2'), 'Home')
  await settle()
  expect(document.activeElement).toBe(row(view, 'm1'))

  const inside = [...row(view, 'm1').querySelectorAll('button')]
  expect(inside.map((control) => control.textContent)).toEqual(['Answer', 'Later'])
  expect(key(row(view, 'm1'), 'Tab').defaultPrevented).toBe(true)
  expect(document.activeElement).toBe(inside[0]!)
  key(inside[0]!, 'Tab')
  expect(document.activeElement).toBe(inside[1]!)
  // The browser's own Tab goes on from an empty element behind the list, not through the other rows.
  expect(key(inside[1]!, 'Tab').defaultPrevented).toBe(false)
  expect(document.activeElement?.className).toBe('ui-messages__edge')
  expect(box(view).compareDocumentPosition(document.activeElement!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  row(view, 'm1').focus()
  key(row(view, 'm1'), 'Tab', { shiftKey: true })
  expect(document.activeElement?.textContent).toBe('Mark read')
  key(document.activeElement!, 'Tab', { shiftKey: true })
  expect(box(view).compareDocumentPosition(document.activeElement!) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()

  inside[0]!.focus()
  key(inside[0]!, 'Escape')
  expect(document.activeElement).toBe(row(view, 'm1'))
  key(row(view, 'm1'), 'Escape')
  expect(heard.filter(([name]) => name === 'leave')).toHaveLength(1)
})

test('only the message under the pointer or the keys draws its actions; keys of a field in it stay the field\'s', async () => {
  const slots = { text: ({ message }: { message: ListMessage }) => (message.id === 'm2' ? [field()] : [message.text]), actions: () => [button('Later')] }
  const { view } = await mountList(many(1, 3), {}, slots as never)
  const shown = () => [...view.root.querySelectorAll('[data-message-actions]')].map((element) => element.closest<HTMLElement>('[data-message]')!.dataset['message'])
  expect(shown()).toEqual([])
  row(view, 'm1').dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  await settle()
  expect(shown()).toEqual(['m1'])
  row(view, 'm3').dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  await settle()
  expect(shown()).toEqual(['m3'])
  // With a mouse alone no row has a Button for them.
  expect(view.root.querySelector('.ui-message__more')).toBeNull()
  const input = row(view, 'm2').querySelector('input')!
  input.focus()
  expect(key(input, 'ArrowUp').defaultPrevented).toBe(false)
  expect(document.activeElement).toBe(input)
})

test('a finger finds the actions of each message behind a Button that says whose it is; the words themselves are not pressed', async () => {
  const media = globalThis.matchMedia
  globalThis.matchMedia = ((query: string) => (query === '(any-pointer: coarse)' ? { matches: true, addEventListener() {}, removeEventListener() {} } : media(query))) as typeof matchMedia
  const { view } = await mountList([...many(1, 2), say('m3', 'ines'), say('m4', 'bo', { deletedAt: '2027-01-19T09:00' }), say('m5', 'leyla')], {}, { actions: ({ message }: { message: ListMessage }) => [message.id === 'm5' ? h(Comment) : button('Later')] } as never)
  globalThis.matchMedia = media
  const more = (id: string) => row(view, id).querySelector<HTMLButtonElement>('.ui-message__more')
  const shown = () => [...view.root.querySelectorAll('[data-message-actions]')].map((element) => element.closest<HTMLElement>('[data-message]')!.dataset['message'])
  expect(more('m1')!.getAttribute('aria-label')).toBe('Actions, Bo Li, 8:01 AM')
  expect(more('m3')!.getAttribute('aria-label')).toStartWith('Actions, You, ')
  expect(more('m4')).toBeNull()
  // Nothing can be done with this one.
  expect(more('m5')).toBeNull()
  more('m1')!.click()
  await settle()
  expect([shown(), more('m1')!.getAttribute('aria-expanded')]).toEqual([['m1'], 'true'])
  more('m2')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  more('m2')!.click()
  await settle()
  expect(shown()).toEqual(['m2'])
  more('m2')!.click()
  await settle()
  expect(shown()).toEqual([])
  row(view, 'm1').querySelector<HTMLElement>('.ui-message__text')!.dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'touch' }))
  await settle()
  expect(shown()).toEqual([])
})

test('each message is said once and whole: not the history, not what streams, not what is one\'s own, a refusal is', async () => {
  const { view, list } = await mountList(many(1, 3))
  const heard: (string | null)[] = []
  const observer = new MutationObserver(() => heard.push(region(view).textContent))
  observer.observe(region(view), { childList: true, characterData: true, subtree: true })
  expect(box(view).getAttribute('aria-live')).toBe('off')
  expect(region(view).textContent).toBe('')
  list.value = [...many(-9, 5), ...list.value]
  await settle()
  list.value = [...list.value, say('m4', 'ines', { state: 'sending' })]
  await settle()
  list.value = [...list.value, say('m5', 'bo', { text: 'Half', streaming: true })]
  await settle()
  list.value = list.value.map((message) => (message.id === 'm5' ? { ...message, text: 'Half a word' } : message))
  await settle()
  expect(heard).toEqual([])
  list.value = list.value.map((message) => (message.id === 'm5' ? { ...message, text: 'Half a word more', streaming: false } : message))
  await settle()
  expect(heard).toEqual(['Bo Li: Half a word more'])
  list.value = list.value.map((message) => (message.id === 'm4' ? { ...message, state: 'failed', error: 'You are offline.' } : message))
  await settle()
  expect(heard.at(-1)).toBe('text m4 Not sent. You are offline.')
  list.value = [...list.value, ...many(10, 5)]
  await settle()
  expect(heard.at(-1)).toBe('5 new messages')
  expect(heard).toHaveLength(3)
  observer.disconnect()
})

test('the earlier page is asked for once, and again only after an answer', async () => {
  const { view, list, props, heard } = await mountList(many(20, 20), { older: 'more' })
  const screen = layout(view)
  const asked = () => heard.filter(([name]) => name === 'older').length
  screen.scroll(1200)
  const before = asked()
  screen.scroll(300)
  screen.scroll(200)
  expect(asked()).toBe(before + 1)
  props.value = { older: 'loading' }
  await settle()
  screen.scroll(100)
  expect(asked()).toBe(before + 1)
  list.value = [...many(10, 10), ...list.value]
  props.value = { older: 'more' }
  await settle()
  screen.report()
  expect(asked()).toBe(before + 1) // a page further away from the top now
  props.value = { older: 'failed' }
  await settle()
  ;[...view.root.querySelectorAll('button')].find((control) => control.textContent === 'Retry')!.click()
  expect(asked()).toBe(before + 2)
})

test('a refused message says why and is sent again under its own id; a deleted one keeps its place without its text', async () => {
  const { view, heard } = await mountList([say('m1', 'ines', { state: 'failed', error: 'Too long.' }), say('m2', 'bo', { deletedAt: '2027-01-19T09:00:00' }), say('m3', 'ines', { state: 'waiting' })])
  const labels = (id: string) => [...row(view, id).querySelectorAll('button')].map((control) => control.textContent)
  expect(row(view, 'm1').textContent).toContain('Not sent. Too long.')
  expect(labels('m1')).toEqual(['Send again']) // the page does not take it back, so nothing offers it
  row(view, 'm1').querySelector('button')!.click()
  expect(heard).toContainEqual(['retry', 'm1'])
  expect(row(view, 'm2').textContent).toContain('Message deleted')
  expect(row(view, 'm2').textContent).not.toContain('text m2')
  expect(row(view, 'm3').textContent).toContain('Goes out when the connection is back')
})

test('a refusal is said beside a count of others, and the same words twice are two', async () => {
  const { view, list } = await mountList([say('m1', 'bo'), say('m2', 'ines', { state: 'sending' })])
  list.value = [list.value[0]!, say('m2', 'ines', { state: 'failed', error: 'You are offline.' }), ...many(10, 4)]
  await settle()
  expect(region(view).textContent).toBe('text m2 Not sent. You are offline. 4 new messages')
  list.value = [...list.value, say('m20', 'bo', { text: 'Yes' })]
  await settle()
  const first = region(view).firstElementChild
  list.value = [...list.value, say('m21', 'bo', { text: 'Yes' })]
  await settle()
  expect(region(view).textContent).toBe('Bo Li: Yes')
  expect(region(view).firstElementChild).not.toBe(first)
})

test('Tab from the line of the new ones comes to the first of them', async () => {
  const { view } = await mountList(many(1, 5), { newFrom: 'm3' })
  const read = [...view.root.querySelectorAll('button')].find((control) => control.textContent === 'Mark read')!
  read.focus()
  key(read, 'Tab')
  expect(document.activeElement).toBe(row(view, 'm3'))
})

test('Retry of the earlier ones goes with its press, the focus stays in the conversation', async () => {
  const { view, props, heard } = await mountList(many(1, 3), { older: 'failed' })
  const retry = [...view.root.querySelectorAll('button')].find((control) => control.textContent === 'Retry')!
  retry.focus()
  retry.click()
  props.value = { older: 'loading' }
  await settle()
  expect(heard).toContainEqual(['older'])
  expect(document.activeElement).toBe(row(view, 'm1'))
})

test('what came while a finger holds the list is below, and not seen', async () => {
  const { view, list, heard } = await mountList(many(1, 6))
  const screen = layout(view)
  screen.report()
  const seen = () => heard.filter(([name]) => name === 'seen').map(([, id]) => id)
  jest.useFakeTimers()
  const wait = async (ms: number) => { for (let round = 0; round < 6; round++) await Promise.resolve(); jest.advanceTimersByTime(ms); for (let round = 0; round < 6; round++) await Promise.resolve() }
  box(view).dispatchEvent(new Event('touchstart'))
  list.value = [...list.value, say('m9', 'bo')]
  await wait(3000)
  expect(seen()).toEqual([])
  // The second begins when it is in sight, and begins anew when it was out of it.
  screen.scroll(300)
  await wait(900)
  screen.wheel(100)
  await wait(200)
  screen.wheel(300)
  await wait(900)
  expect(seen()).toEqual([])
  await wait(200)
  expect(seen()).toEqual(['m9'])
})

test('the newest message counts as seen after a second at the end, once', async () => {
  jest.useFakeTimers()
  const list = shallowRef(many(1, 3))
  const seen: string[] = []
  mount(MessageList as Component, () => ({ messages: list.value, authorOf: (id: string) => ({ name: id }), label: 'Messages', onSeen: (id: string) => seen.push(id) }))
  const wait = async (ms: number) => { for (let round = 0; round < 6; round++) await Promise.resolve(); jest.advanceTimersByTime(ms); for (let round = 0; round < 6; round++) await Promise.resolve() }
  await wait(900)
  expect(seen).toEqual([])
  list.value = [...list.value, say('m4', 'bo')]
  await wait(1100)
  expect(seen).toEqual(['m4'])
  await wait(5000)
  expect(seen).toEqual(['m4'])
  // Nobody has read an answer that is still written.
  list.value = [...list.value, say('m5', 'bo', { streaming: true })]
  await wait(5000)
  expect(seen).toEqual(['m4'])
  list.value = [...list.value.slice(0, -1), say('m5', 'bo')]
  await wait(1100)
  expect(seen).toEqual(['m4', 'm5'])
})

function button(label: string) {
  return h('button', { type: 'button' }, label)
}
function field() {
  return h('input', { type: 'text' })
}

test('the first words in an empty conversation are said, and the first question goes to the top like every other', async () => {
  const { view, list } = await mountList([])
  list.value = [say('m1', 'bo')]
  await settle()
  expect(region(view).textContent).toBe('Bo Li: text m1')

  const asked = await mountList([], { variant: 'turns' })
  const screen = layout(asked.view)
  asked.list.value = [say('m1', 'ines')]
  await settle()
  screen.report()
  // The room under it: the answer grows into it, and the question stays where it is.
  expect((box(asked.view).firstElementChild as HTMLElement).style.minHeight).toBe('400px')
})

test('a conversation that is opened is not read out, however short it is', async () => {
  const { view, list, props } = await mountList([], { loading: true })
  props.value = { loading: false }
  list.value = [say('m1', 'bo')]
  await settle()
  expect(region(view).textContent).toBe('')
})

test('the day comes along when the reader scrolls, not when the list goes to a place by itself', async () => {
  const { view } = await mountList(many(20, 20), { newFrom: 'm25' })
  const screen = layout(view)
  screen.report()
  box(view).dispatchEvent(new Event('scroll'))
  expect(box(view).dataset['moving']).toBeUndefined()
  screen.scroll(screen.top - 200)
  expect(box(view).dataset['moving']).toBe('')
})

test('led to a message, the list goes there only when it is out of sight; it has the focus, and the first key on it brings its actions', async () => {
  let list: { show(id: string, focus?: boolean): boolean } | null = null
  const { view } = await mountList(many(1, 20), { ref: (each: typeof list) => { list = each } }, { actions: () => [button('Later')] })
  const screen = layout(view)
  screen.scroll(800)
  expect(list!.show('m10')).toBe(true)
  expect([screen.top, document.activeElement]).toEqual([800, row(view, 'm10')])
  expect(list!.show('m2')).toBe(true)
  expect([screen.place('m2'), document.activeElement]).toEqual([80, row(view, 'm2')])
  expect(list!.show('gone')).toBe(false)
  expect([list!.show('m10', false), document.activeElement]).toEqual([true, row(view, 'm2')])
  list!.show('m2')
  key(row(view, 'm2'), 't')
  await settle()
  expect(row(view, 'm2').querySelector('[data-message-actions]')).toBeTruthy()
})

test('up to a screen it glides there, whatever comes meanwhile; the message is tinted, and the one that lies under the resting pointer then is not meant', async () => {
  const root = document.documentElement
  for (const [token, value] of [['--ui-motion', '1'], ['--ui-duration', '200ms']] as const) root.style.setProperty(token, value)
  onTestFinished(() => root.removeAttribute('style'))
  let show: (id: string, focus: boolean) => boolean = () => false
  const { view, list } = await mountList(many(1, 20), { ref: (each: { show: typeof show } | null) => { show = each?.show ?? show } }, { actions: () => [button('Later')] })
  const screen = layout(view)
  screen.report()
  screen.wheel(1600)
  const point = (type: string, id: string, y: number) => row(view, id).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', screenY: y }))
  const tools = () => [...view.root.querySelectorAll('[data-message-actions]')].map((each) => each.closest<HTMLElement>('[data-message]')!.dataset['message'])
  await new Promise((resolve) => setTimeout(resolve, 320)) // what a link names right after the opening stands there at once
  point('pointerover', 'm18', 200)
  await nextTick()
  expect(tools()).toEqual(['m18'])

  let share = 0.5
  box(view).animate = () => ({ effect: { getComputedTiming: () => ({ progress: share }) }, cancel: () => undefined }) as unknown as Animation
  show('m14', false)
  await nextTick()
  expect([screen.top, row(view, 'm14').classList.contains('ui-changed')]).toEqual([1600, true])
  await new Promise(requestAnimationFrame)
  expect(screen.top).toBe(1410)
  list.value = [...list.value, say('m21', 'bo')]
  await settle(1)
  screen.above.set('m2', 100)
  screen.report()
  share = 1
  await new Promise(requestAnimationFrame)
  await nextTick()
  expect([screen.place('m14'), jump(view)?.textContent]).toEqual([80, expect.stringContaining('1 new message')])

  point('pointerover', 'm15', 200)
  await nextTick()
  expect(tools()).toEqual([])
  point('pointermove', 'm15', 204)
  await nextTick()
  expect(tools()).toEqual(['m15'])

  // More than a screen is no way anybody could follow.
  show('m3', false)
  expect(screen.place('m3')).toBe(80)
  row(view, 'm3').dispatchEvent(new Event('animationend', { bubbles: true }))
  await nextTick()
  expect(view.root.querySelector('.ui-changed')).toBeNull()
})

test('a day that begins with new messages is marked: one line can say both, on a phone where the day is a short word', async () => {
  const marked = (view: Mounted) => [...view.root.querySelectorAll('.ui-messages__day')].map((day) => day.hasAttribute('data-new'))
  const old = [say('m1', 'bo', { at: '2027-01-18T08:00:00' }), ...many(2, 2)]
  let width = 700
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width })
  onTestFinished(() => { delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth })
  const { view, props } = await mountList(old, { newFrom: 'm2' })
  expect(marked(view)).toEqual([false, true])
  props.value = { newFrom: 'm3' }
  await settle()
  expect(marked(view)).toEqual([false, false])
  width = 360
  expect(marked((await mountList(old, { newFrom: 'm2' })).view)).toEqual([false, false])
  expect(marked((await mountList([say('m1', 'bo', { at: '2026-01-18T08:00:00' }), say('m2', 'bo', { at: new Date().toISOString() })], { newFrom: 'm2' })).view)).toEqual([false, true])
})

test('Mark read takes the line away and no message with it, and the focus goes to the first that was new', async () => {
  const { view, props } = await mountList(many(1, 4), { newFrom: 'm3' })
  const before = ['m2', 'm3', 'm4'].map((id) => row(view, id))
  const read = [...view.root.querySelectorAll('button')].find((control) => control.textContent === 'Mark read')!
  read.focus()
  props.value = {}
  await settle()
  expect(read.isConnected).toBe(false)
  expect(['m2', 'm3', 'm4'].map((id) => row(view, id))).toEqual(before)
  expect(document.activeElement).toBe(row(view, 'm3'))
})

test('a message sent again keeps the focus that was on its Button', async () => {
  const { view, list } = await mountList([say('m1', 'bo'), say('m2', 'ines', { state: 'failed' })])
  row(view, 'm2').querySelector('button')!.focus()
  list.value = [list.value[0]!, say('m2', 'ines', { state: 'sending' })]
  await settle()
  expect(document.activeElement).toBe(row(view, 'm2'))
})

test('also in a browser, which says that the focus leaves the Button while the row is drawn: its actions go then, and it is drawn once more', async () => {
  const { view, list } = await mountList([say('m1', 'bo'), say('m2', 'ines', { state: 'failed' })])
  const { removeChild } = Node.prototype
  const removal = spyOn(Node.prototype, 'removeChild').mockImplementation(function <T extends Node>(this: Node, child: T): T {
    if (child.contains(document.activeElement)) document.activeElement!.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    return removeChild.call(this, child) as T
  })
  onTestFinished(() => void removal.mockRestore())
  // By key: the Tab key comes to the message, then to its Button.
  key(document.body, 'Tab')
  row(view, 'm2').focus()
  row(view, 'm2').querySelector('button')!.focus()
  await settle()
  expect([document.activeElement!.tagName, row(view, 'm2').hasAttribute('data-active')]).toEqual(['BUTTON', true])
  list.value = [list.value[0]!, say('m2', 'ines', { state: 'sending' })]
  await settle()
  expect(document.activeElement).toBe(row(view, 'm2'))
})

test('Tab goes from the newest message to what stands behind it, and back into it; without a message it is the browser\'s', async () => {
  const slots = { end: () => [button('Yes, check'), button('No')], empty: () => [button('Which orders are late?'), button('Who is on hold?')] }
  const { view, list } = await mountList(many(1, 3), {}, slots as never)
  row(view, 'm3').focus()
  key(row(view, 'm3'), 'Tab')
  expect(document.activeElement?.textContent).toBe('Yes, check')
  key(document.activeElement!, 'Tab')
  expect(document.activeElement?.textContent).toBe('No')
  expect(key(document.activeElement!, 'Tab').defaultPrevented).toBe(false)
  const last = [...view.root.querySelectorAll('button')].find((control) => control.textContent === 'Yes, check')!
  last.focus()
  key(last, 'Tab', { shiftKey: true })
  expect(document.activeElement).toBe(row(view, 'm3'))

  list.value = []
  await settle()
  document.dispatchEvent(new PointerEvent('pointerdown')) // the hand, and no longer the Tab key
  const first = view.root.querySelector<HTMLElement>('button')!
  first.focus()
  expect(key(first, 'Tab').defaultPrevented).toBe(false)
  expect(document.activeElement?.textContent).toBe('Which orders are late?') // the browser goes on from here, to the next question
})

test('a message put into the list that was given is counted and said like one in a new list', async () => {
  const messages = reactive(many(1, 20))
  const view = mount(MessageList as Component, () => ({ messages, authorOf: (id: string) => ({ name: names[id] ?? id }), label: 'Messages', me: 'ines' }))
  await settle()
  layout(view).wheel(700)
  messages.push(say('m30', 'bo'))
  await settle()
  expect(region(view).textContent).toBe('Bo Li: text m30')
  expect(jump(view)?.textContent).toBe('1 new message')
})

test('a list that is not on the screen counts nothing as seen', async () => {
  const looks: ((entries: { isIntersecting: boolean }[]) => void)[] = []
  const original = globalThis.IntersectionObserver
  globalThis.IntersectionObserver = class { constructor(look: (entries: { isIntersecting: boolean }[]) => void) { looks.push(look) } observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } } as never
  jest.useFakeTimers()
  try {
    const seen: string[] = []
    mount(MessageList as Component, () => ({ messages: many(1, 3), authorOf: (id: string) => ({ name: id }), label: 'Messages', onSeen: (id: string) => seen.push(id) }))
    const wait = async (ms: number) => { for (let round = 0; round < 6; round++) await Promise.resolve(); jest.advanceTimersByTime(ms) }
    looks[0]!([{ isIntersecting: false }])
    await wait(5000)
    expect(seen).toEqual([])
    looks[0]!([{ isIntersecting: true }])
    await wait(600)
    looks[0]!([{ isIntersecting: false }])
    await wait(5000)
    expect(seen).toEqual([])
    looks[0]!([{ isIntersecting: true }])
    await wait(1100)
    expect(seen).toEqual(['m3'])
  } finally {
    globalThis.IntersectionObserver = original
  }
})

test('the cells of a table are said apart, and a long table by its rows only', () => {
  const article = (rows: number) => {
    const element = document.createElement('article')
    element.innerHTML = `<div data-spoken><p>Two are late.</p><table><thead><tr><th>Order</th><th>Net</th></tr></thead><tbody>${'<tr><td>SO-1</td><td>€5</td></tr>'.repeat(rows)}</tbody></table><p>Shall I write?</p></div>`
    return element
  }
  const table = (rows: number) => `A table with ${rows} rows.`
  expect(spokenText(article(1), table)).toBe('Two are late. Order, Net SO-1, €5 Shall I write?')
  expect(spokenText(article(12), table)).toBe('Two are late. A table with 12 rows. Shall I write?')
})

test('an answer that broke off and is whole after all is read out, under the same id', async () => {
  const { view, list } = await mountList([say('m1', 'ines'), say('m2', 'bo', { text: 'Three open', broken: true })], { variant: 'turns' })
  list.value = [list.value[0]!, say('m2', 'bo', { text: 'Three open orders.' })]
  await settle()
  expect(region(view).textContent).toBe('Three open orders.')
  list.value = [list.value[0]!, say('m2', 'bo', { text: 'Three open orders, edited.' })]
  await settle()
  expect(region(view).textContent).toBe('Three open orders.')
})

test('a conversation that is opened again stands where the reader left it, and at its end when something came since', async () => {
  const messages = many(20, 20)
  const first = await mountList(messages, { placeKey: 'round' })
  const screen = layout(first.view)
  screen.scroll(730) // m27 stands 30 above the edge
  first.view.unmount()
  measured?.mockRestore()
  const open = async (now: ListMessage[], height?: number) => {
    const { view, list } = await mountList([], { placeKey: 'round' })
    const screen = layout(view, height)
    list.value = now
    await settle()
    return { view, screen }
  }
  // The field under the list is higher only a moment later: the place is that of the line, not a share of the room.
  const second = await open(messages, 440)
  expect(second.screen.place('m27')).toBe(-30)
  second.view.unmount()
  measured?.mockRestore()
  expect((await open([...messages, say('m45', 'bo')])).screen.top).toBe(1700)
})

test('an agent among people has a square sign with its job', async () => {
  const { view } = await mountList([say('m1', 'bo'), say('m2', 'desk')], { authorOf: (id: string) => (id === 'desk' ? { name: 'Desk', kind: 'agent', icon: 'receipt-text' } : { name: 'Bo Li' }) })
  expect([...view.root.querySelectorAll<HTMLElement>('.ui-avatar')].map((sign) => [sign.dataset['kind'], sign.querySelector('svg') !== null])).toEqual([['person', false], ['agent', true]])
})

test('another conversation whose messages are counted alike is opened, not read out, and its newest is seen, too', async () => {
  const { view, list, props, heard } = await mountList([say('m1', 'bo'), say('m2', 'bo')], { placeKey: 'orders' })
  jest.useFakeTimers()
  const wait = async (ms: number) => { for (let round = 0; round < 6; round++) await Promise.resolve(); jest.advanceTimersByTime(ms); for (let round = 0; round < 6; round++) await Promise.resolve() }
  const seen = () => heard.filter(([name]) => name === 'seen').map(([, id]) => id)
  list.value = [...list.value] // the second begins with a look
  await wait(1100)
  props.value = { placeKey: 'vans' }
  list.value = [say('m1', 'ines'), say('m2', 'bo', { text: 'Van 3 is back' }), say('m3', 'bo')]
  await wait(1100)
  expect(region(view).textContent).toBe('')
  props.value = { placeKey: 'hall' }
  list.value = [say('m2', 'bo'), say('m3', 'bo')]
  await wait(1100)
  expect(seen().slice(-2)).toEqual(['m3', 'm3'])
  expect(region(view).textContent).toBe('')
})

test('with new ones to read the way down stands as soon as one of them is out of sight', async () => {
  const messages = many(1, 9)
  const { view, props } = await mountList(messages)
  const screen = layout(view)
  screen.report()
  screen.wheel(400) // the last one of 100 is below
  await settle()
  expect(jump(view)).toBeNull()
  props.value = { newFrom: 'm7' }
  await settle()
  screen.report()
  await settle()
  expect(jump(view)?.textContent).toBe('Jump to latest')
  props.value = { newFrom: 'm7', waits: 'Needs your answer' }
  await settle()
  expect(jump(view)?.textContent).toBe('Needs your answer')
})
