// HoverCard mounted: when the card comes and goes, what a press does with a button and with a link,
// how the keyboard goes in and out, and that only one is shown. The place is place.ts's test.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { key, mount, type Mounted } from '../../scripts/test/mount'
import { usePopovers } from '../../scripts/test/popover'
import HoverCard, { cardDelay, cardGrace, cardNext, forget } from './HoverCard.vue'

usePopovers()
let view: Mounted | undefined
let told: string[] = []
beforeEach(() => {
  forget()
  jest.useFakeTimers()
  told = []
})
afterEach(() => {
  view?.unmount()
  view = undefined
  jest.useRealTimers()
})

async function flush(): Promise<void> {
  for (let round = 0; round < 6; round++) await nextTick()
}
async function pass(ms: number): Promise<void> {
  jest.advanceTimersByTime(ms)
  await flush()
}

const names = ['Nele Voss', 'Kofi Mensah']
/** Two names in a list, as buttons or as links, and a button after them. */
function people(tag: 'button' | 'a' = 'button'): Mounted {
  return mount(defineComponent({
    render: () => [
      ...names.map(name => h(HoverCard, { label: name, onOpen: () => told.push(`open ${name}`), onClose: () => told.push(`close ${name}`) }, {
        default: () => h(tag, tag === 'a' ? { href: '#there' } : { type: 'button' }, name),
        card: ({ close }: { close: () => void }) => [h('p', `About ${name}`), h('button', { type: 'button', onClick: close }, 'Message')],
      })),
      h('button', { type: 'button' }, 'After'),
    ],
  }))
}
const named = (text: string) => [...view!.root.querySelectorAll<HTMLElement>('button, a')].find(element => element.textContent === text)!
const cards = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
const body = () => cards()[0]!.firstElementChild!
const shown = () => cards().map(card => card.getAttribute('aria-label'))
const pointer = (target: Element, type: 'pointermove' | 'pointerover' | 'pointerout' | 'pointerdown', relatedTarget: Element | null = null, pointerType = 'mouse') =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType, relatedTarget }))
async function hover(name: string): Promise<void> {
  pointer(named(name), 'pointermove')
  await pass(cardDelay)
}

test('a pointer that rests on the name brings the card, one that passes over it does not', async () => {
  view = people()
  pointer(named('Nele Voss'), 'pointermove')
  await pass(cardDelay - 1)
  pointer(named('Nele Voss'), 'pointerout', document.body)
  await pass(cardDelay)
  expect([shown(), told]).toEqual([[], []])
  await hover('Nele Voss')
  expect([shown(), told]).toEqual([['Nele Voss'], ['open Nele Voss']])
})

test('it stays on the way over to it and in it, and leaves a moment after the pointer', async () => {
  view = people()
  await hover('Nele Voss')
  pointer(named('Nele Voss'), 'pointerout', document.body)
  await pass(cardGrace - 1)
  pointer(cards()[0]!, 'pointerover')
  await pass(cardGrace * 3)
  expect(shown()).toEqual(['Nele Voss'])
  pointer(cards()[0]!, 'pointerout', document.body)
  await pass(cardGrace)
  expect([shown(), told.at(-1)]).toEqual([[], 'close Nele Voss'])
})

test('only one is shown, and the neighbour follows without the wait', async () => {
  view = people()
  await hover('Nele Voss')
  pointer(named('Nele Voss'), 'pointerout', named('Kofi Mensah'))
  pointer(named('Kofi Mensah'), 'pointermove')
  await pass(cardNext)
  expect(shown()).toEqual(['Kofi Mensah'])
})

test('a touch is no hover; the tap it ends in opens the card and goes in', async () => {
  view = people()
  pointer(named('Nele Voss'), 'pointermove', null, 'touch')
  await pass(cardDelay)
  expect(shown()).toEqual([])
  named('Nele Voss').click()
  await flush()
  expect([shown(), document.activeElement?.textContent]).toEqual([['Nele Voss'], 'Message'])
})

test('a press keeps it: the pointer may leave, another name does not take its place, the next press closes it', async () => {
  view = people()
  await hover('Nele Voss')
  named('Nele Voss').click()
  await flush()
  pointer(named('Nele Voss'), 'pointerout', named('Kofi Mensah'))
  await hover('Kofi Mensah')
  expect(shown()).toEqual(['Nele Voss'])
  expect([named('Nele Voss').getAttribute('aria-expanded'), named('Nele Voss').getAttribute('aria-controls')]).toEqual(['true', cards()[0]!.id])
  named('Nele Voss').click()
  await flush()
  expect([shown(), named('Nele Voss').getAttribute('aria-expanded'), document.activeElement?.textContent]).toEqual([[], 'false', 'Nele Voss'])
})

test('a press beside it closes it', async () => {
  view = people()
  named('Nele Voss').click()
  await flush()
  pointer(cards()[0]!, 'pointerdown')
  await flush()
  expect(shown()).toEqual(['Nele Voss'])
  pointer(named('After'), 'pointerdown')
  await flush()
  expect(shown()).toEqual([])
})

test('the focus on a name brings the card without new stops for Tab, and ArrowDown goes in', async () => {
  view = people()
  named('Nele Voss').focus()
  await pass(cardDelay)
  expect([shown(), body().hasAttribute('inert'), named('Nele Voss').getAttribute('aria-expanded')]).toEqual([['Nele Voss'], true, 'false'])
  const down = key(named('Nele Voss'), 'ArrowDown')
  await flush()
  expect([down.defaultPrevented, body().hasAttribute('inert'), document.activeElement?.textContent]).toEqual([true, false, 'Message'])
  named('After').focus()
  await flush()
  expect(shown()).toEqual([])
})

test('a card that came by the focus wakes for a pointer that goes straight to it', async () => {
  view = people()
  named('Nele Voss').focus()
  await pass(cardDelay)
  // The box takes the pointer, what is in it does not yet.
  expect([cards()[0]!.hasAttribute('inert'), body().hasAttribute('inert')]).toEqual([false, true])
  // On the name it changes nothing: the next Tab still goes to the next name.
  pointer(named('Nele Voss'), 'pointermove')
  pointer(cards()[0]!, 'pointerover')
  await flush()
  expect(body().hasAttribute('inert')).toBe(true)
  pointer(cards()[0]!, 'pointermove')
  await flush()
  expect(body().hasAttribute('inert')).toBe(false)
})

test('Escape before it comes sends it away, and leaves the key to what lies under it', async () => {
  view = people()
  pointer(named('Nele Voss'), 'pointermove')
  await pass(cardDelay / 2)
  const escape = key(document.body, 'Escape')
  pointer(named('Nele Voss'), 'pointermove')
  await pass(cardDelay)
  expect([shown(), escape.defaultPrevented]).toEqual([[], false])
  pointer(named('Nele Voss'), 'pointerout', document.body)
  await hover('Nele Voss')
  expect(shown()).toEqual(['Nele Voss'])
})

test('a live update that takes the name while the focus is in its card hands it to the next one', async () => {
  const there = ref(['one', 'two'])
  view = mount(defineComponent({ render: () => h('ul', there.value.map((name) => h('li', { key: name }, h(HoverCard, { label: name }, { default: () => h('button', { type: 'button' }, name), card: () => h('button', { type: 'button' }, 'Call') })))) }))
  named('one').click()
  await flush()
  expect(document.activeElement?.textContent).toBe('Call')
  there.value = ['two']
  await flush()
  expect(document.activeElement?.textContent).toBe('two')
})

test('a pointer that leaves the name does not take the card from the focus on it', async () => {
  view = people()
  pointer(named('Nele Voss'), 'pointermove')
  named('Nele Voss').focus()
  await pass(cardDelay / 2)
  pointer(named('Nele Voss'), 'pointerout', document.body)
  await pass(cardDelay)
  expect(shown()).toEqual(['Nele Voss'])
})

test('what is pressed in a card the pointer brought gives the focus to the name', async () => {
  view = people()
  await hover('Kofi Mensah')
  const message = cards()[0]!.querySelector('button')!
  message.focus()
  await flush()
  message.click()
  await flush()
  expect([shown(), document.activeElement?.textContent]).toEqual([[], 'Kofi Mensah'])
})

test('Escape closes it, gives the focus back and shows nothing for that', async () => {
  view = people()
  named('Kofi Mensah').click()
  await flush()
  const escape = key(document.activeElement!, 'Escape')
  await pass(cardDelay)
  expect([shown(), escape.defaultPrevented, document.activeElement?.textContent]).toEqual([[], true, 'Kofi Mensah'])
  // Closed, it leaves the next Escape to the dialog it may stand in.
  expect(key(document.activeElement!, 'Escape').defaultPrevented).toBe(false)
})

test('what opened inside the card closes first', async () => {
  view = people()
  named('Nele Voss').click()
  await flush()
  const inner = Object.assign(document.createElement('div'), { popover: 'auto' })
  inner.setAttribute('popover', 'auto')
  cards()[0]!.append(inner)
  inner.showPopover()
  key(document.activeElement!, 'Escape')
  await flush()
  expect(shown()).toEqual(['Nele Voss'])
  inner.hidePopover()
  key(document.activeElement!, 'Escape')
  await flush()
  expect(shown()).toEqual([])
})

test('a link stays a link: hover and focus show the card, a press follows it, and it says nothing of a dialog', async () => {
  view = people('a')
  await hover('Nele Voss')
  expect([shown(), named('Nele Voss').hasAttribute('aria-haspopup')]).toEqual([['Nele Voss'], false])
  const click = new MouseEvent('click', { bubbles: true, cancelable: true })
  named('Nele Voss').dispatchEvent(click)
  await flush()
  expect([shown(), click.defaultPrevented]).toEqual([[], false])
})

test('it goes with its name', async () => {
  view = people()
  await hover('Nele Voss')
  view.unmount()
  view = undefined
  await flush()
  expect([shown(), told]).toEqual([[], ['open Nele Voss', 'close Nele Voss']])
})
