// CitationText mounted (D69): the marks follow a text that is still being written, one card for all of them.
import { expect, test } from 'bun:test'
import { h, ref, type Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import { isShown, usePopovers } from '../../scripts/test/popover'
import Citation from './Citation.vue'
import CitationText from './CitationText.vue'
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
  expect(view.root.querySelectorAll('ol button')).toHaveLength(0)
})
