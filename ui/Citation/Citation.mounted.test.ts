// CitationText mounted (D69): the marks follow a text that is still being written, one card for all of them.
import { expect, test } from 'bun:test'
import { h, reactive, ref, type Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import { isShown, usePopovers } from '../../scripts/test/popover'
import { TestResizeObserver } from '../../scripts/test/resize'
import Citation from './Citation.vue'
import CitationText from './CitationText.vue'
import { spokenText } from '../blocks/MessageList/said'
import type { CitationSource } from './citations'

usePopovers()
const sources: CitationSource[] = [{ title: 'Handbook for drivers', quote: 'At 7 °C or below.' }, { title: 'Price list 2025', gone: true }, { title: 'Terms', href: '#terms' }]

async function mountText(first: string) {
  const html = ref(first)
  const opened: number[] = []
  const view = mount(CitationText as Component, () => ({ sources, list: true, onOpen: (_: CitationSource, n: number) => opened.push(n) }), { default: () => h('p', { innerHTML: html.value }) })
  await settle()
  const marks = () => [...view.root.querySelectorAll<HTMLButtonElement>('.ui-citation-mark')]
  const card = view.root.querySelector<HTMLElement>('[popover]')!
  return { view, html, opened, marks, card }
}

test('marks appear as the text grows, and the open card hangs on the new mark of the same number', async () => {
  const { html, marks, card } = await mountText('Keep it cold [1]')
  marks()[0]!.click()
  await settle()
  expect(isShown(card)).toBe(true)
  expect(card.textContent).toContain('At 7 °C or below.')
  html.value = 'Keep it cold [1], and the old price [2]'
  await settle()
  expect(marks()).toHaveLength(2)
  expect(isShown(card)).toBe(true)
  marks()[1]!.click()
  await settle()
  expect(card.getAttribute('aria-label')).toBe('Price list 2025')
  expect(card.textContent).toContain('not available')
  expect(card.querySelector('button, a')).toBeNull()
})

test('a second press on the number closes its card', async () => {
  const { marks, card } = await mountText('Cold [1]')
  const press = async () => {
    marks()[0]!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    marks()[0]!.click()
    await settle()
  }
  await press()
  expect(marks()[0]!.getAttribute('aria-expanded')).toBe('true')
  await press()
  expect(isShown(card)).toBe(false)
  expect(marks()[0]!.hasAttribute('aria-expanded')).toBe(false)
})

test('the card and the list open a source, by its number', async () => {
  const { view, opened, marks, card } = await mountText('Cold [1]')
  marks()[0]!.click()
  await settle()
  card.querySelector('button')!.click()
  await settle()
  expect(isShown(card)).toBe(false)
  view.root.querySelector<HTMLElement>('ol a')!.click()
  expect(opened).toEqual([1, 3])
  expect(view.root.querySelector('summary')!.textContent).toContain('3 sources')
})

test('Citation is one mark of its own', async () => {
  const view = mount(Citation as Component, () => ({ n: 4, source: sources[0] }))
  await settle()
  const mark = view.root.querySelector<HTMLButtonElement>('.ui-citation-mark')!
  expect(mark.getAttribute('aria-label')).toBe('Source 4: Handbook for drivers')
  mark.click()
  await settle()
  expect(view.root.querySelector('blockquote')!.textContent).toBe('At 7 °C or below.')
})

test('the next number takes over: only one says that it is open, and a source that is gone leads nowhere', async () => {
  const { view, marks } = await mountText('Cold [1], old [2]')
  marks()[0]!.click()
  await settle()
  marks()[1]!.click()
  await settle()
  expect(marks().map((mark) => mark.getAttribute('aria-expanded'))).toEqual([null, 'true'])
  expect([...view.root.querySelectorAll('.ui-citation-text__source')].map((one) => one.localName)).toEqual(['button', 'div', 'a'])
})

test('without anybody who listens there is no Open on a source without an address', async () => {
  const view = mount(CitationText as Component, () => ({ sources, list: true }), { default: () => h('p', 'Cold [1], as agreed [3]') })
  await settle()
  const [cold, agreed] = view.root.querySelectorAll<HTMLButtonElement>('.ui-citation-mark')
  cold!.click()
  await settle()
  const card = view.root.querySelector('[popover]')!
  expect(card.querySelector('button, a')).toBeNull()
  agreed!.click()
  await settle()
  expect(card.querySelector('a')!.getAttribute('href')).toBe('#terms')
  expect([...view.root.querySelectorAll('.ui-citation-text__source')].map((one) => one.localName)).toEqual(['button', 'div', 'a']) // the first shows its passage
})

test('a line of the list shows its passage as the number does', async () => {
  const { view, opened, card } = await mountText('Cold [1]')
  const line = view.root.querySelector<HTMLButtonElement>('ol button')!
  line.click()
  await settle()
  expect(isShown(card)).toBe(true)
  expect(card.textContent).toContain('At 7 °C or below.')
  expect([line.getAttribute('aria-expanded'), opened]).toEqual(['true', []])
  card.querySelector('button')!.click()
  await settle()
  expect([opened, isShown(card), line.getAttribute('aria-expanded')]).toEqual([[1], false, null])
})

test('a text drawn anew keeps the card and the focus at the number in the same place', async () => {
  const { html, marks, card } = await mountText('Cold [1], colder [1]')
  marks()[1]!.focus()
  marks()[1]!.click()
  await settle()
  marks()[1]!.focus()
  html.value = 'Cold [1], colder [1], and then some'
  await settle()
  expect(isShown(card)).toBe(true)
  expect(marks().map((mark) => mark.getAttribute('aria-expanded'))).toEqual([null, 'true'])
  expect(document.activeElement).toBe(marks()[1]!)
  marks()[1]!.blur()
  await settle()
  html.value = 'Cold [1], colder [1], and that was all'
  await settle()
  expect(document.activeElement).toBe(document.body)
})

test('a Citation of its own inside the text opens its own card only', async () => {
  const view = mount(CitationText as Component, () => ({ sources }), { default: () => h('p', ['Late.', h(Citation as Component, { n: 1, source: { title: 'Terms of delivery', quote: 'By 12:00.' } })]) })
  await settle()
  view.root.querySelector<HTMLButtonElement>('p .ui-citation-mark')!.click()
  await settle()
  expect([...view.root.querySelectorAll<HTMLElement>('[popover]')].filter(isShown).map((one) => one.querySelector('blockquote')?.textContent)).toEqual(['By 12:00.'])
})

test('the passage is word for word: a number in brackets in it stays one, also inside a text with numbers', async () => {
  const view = mount(CitationText as Component, () => ({ sources }), { default: () => h('p', ['Late [1]', h(Citation as Component, { n: 2, source: { title: 'Price list', quote: 'Grade [1] costs 3 EUR.' } })]) })
  await settle()
  expect([...view.root.querySelectorAll('blockquote')].map((one) => [one.textContent, one.querySelector('button')])).toEqual([['Grade [1] costs 3 EUR.', null]])
})

test('sources that are added to the same list, or renamed in it, reach the text', async () => {
  const growing = reactive<CitationSource[]>([{ title: 'Handbook' }])
  const view = mount(CitationText as Component, () => ({ sources: growing }), { default: () => h('p', { innerHTML: 'Cold [1], late [2]' }) })
  await settle()
  const names = () => [...view.root.querySelectorAll('.ui-citation-mark')].map((mark) => mark.getAttribute('aria-label'))
  expect(names()).toEqual(['Source 1: Handbook'])
  growing.push({ title: 'Terms' })
  growing[0]!.title = 'Handbook 2027'
  await settle()
  expect(names()).toEqual(['Source 1: Handbook 2027', 'Source 2: Terms'])
})

test('Escape goes back to the number that stands there now, not to the one the text has replaced', async () => {
  const { html, marks, card } = await mountText('Cold [1]')
  marks()[0]!.focus()
  marks()[0]!.click()
  await settle()
  expect(document.activeElement).toBe(card)
  html.value = 'Cold [1], and then some'
  await settle()
  card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  card.hidePopover()
  await settle()
  expect(document.activeElement).toBe(marks()[0]!)
})

test('a passage longer than its card can be scrolled with the keys', async () => {
  const { marks, card } = await mountText('Cold [1]')
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { value: 400, configurable: true })
  marks()[0]!.click()
  await settle()
  const quote = card.querySelector('blockquote')!
  expect(quote.hasAttribute('tabindex')).toBe(false)
  TestResizeObserver.last!.report()
  await settle()
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight')
  expect(quote.tabIndex).toBe(0)
})

test('a card that was opened with the pointer goes when the focus goes on, and stays while it goes into it', async () => {
  const { view, marks, card } = await mountText('Cold [1] and <a href="#next">the next one</a>')
  marks()[0]!.focus()
  marks()[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  await settle()
  card.querySelector('button')!.focus()
  expect(isShown(card)).toBe(true)
  marks()[0]!.focus()
  expect(isShown(card)).toBe(true)
  view.root.querySelector<HTMLElement>('a[href="#next"]')!.focus()
  expect(isShown(card)).toBe(false)
})

test('a source that goes while its card is open keeps the focus there, its place, and nothing to open', async () => {
  const known = ref<CitationSource[]>([{ title: 'Handbook for drivers', place: 'Chapter 4.2', quote: 'At 7 °C or below.' }])
  const view = mount(CitationText as Component, () => ({ sources: known.value, onOpen: () => undefined }), { default: () => h('p', 'Cold [1]') })
  await settle()
  view.root.querySelector<HTMLElement>('.ui-citation-mark')!.click()
  await settle()
  const card = view.root.querySelector<HTMLElement>('[popover]')!
  card.querySelector('button')!.focus()
  known.value = [{ ...known.value[0]!, gone: true }]
  await settle()
  expect(document.activeElement).toBe(card)
  expect(card.textContent).toContain('Chapter 4.2')
  expect(card.textContent).toContain('not available')
})

test('a message that is read out says the text, not what stands behind its numbers', async () => {
  const { view } = await mountText('Cold [1]')
  view.root.setAttribute('data-spoken', '')
  expect(spokenText(view.root.parentElement)).toBe('Cold')
})
