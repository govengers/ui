// Steps mounted: what is behind one is said and not only coloured; the same steps in one line where room is short.
import { afterEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Steps from './Steps.vue'
import type { Step } from './steps'

const steps: Step[] = [
  { key: 'company', label: 'Company', state: 'done', open: true },
  { key: 'tax', label: 'Tax settings', state: 'failed', text: 'The number is not valid', open: true },
  { key: 'bank', label: 'Bank account', state: 'skipped' },
  { key: 'people', label: 'People', state: 'current' },
  { key: 'import', label: 'Import', state: 'upcoming' },
]
const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
/** jsdom lays nothing out: every box says this width, until the test is over. */
const wide = (px: number): void => void Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => px })
afterEach(() => void Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth'))

test('wide: every step with its state in words, and only the open ones can be pressed', async () => {
  wide(900)
  const went: string[] = []
  const { root } = mount(Steps as Component, () => ({ steps, label: 'First set-up', onGo: (key: string) => went.push(key) }))
  await settle()
  expect(root.querySelector('ol')?.getAttribute('aria-label')).toBe('First set-up')
  expect([...root.querySelectorAll('.ui-steps__name')].map(text)).toEqual(['Company, Done', 'Tax settings, Failed', 'Bank account, Skipped', 'People', 'Import'])
  expect(text(root.querySelector('[aria-current="step"]'))).toBe('People')
  expect(root.querySelectorAll('button')).toHaveLength(2)
  root.querySelectorAll('button')[1]!.click()
  expect(went).toEqual(['tax'])
})

test('narrow: one button that says it all and opens the list; a step taken there folds it up again', async () => {
  wide(358)
  const went: string[] = []
  const { root } = mount(Steps as Component, () => ({ steps, label: 'First set-up', onGo: (key: string) => went.push(key) }))
  await settle()
  const brief = root.querySelector<HTMLButtonElement>('button')!
  expect(brief.getAttribute('aria-label')).toBe('First set-up: People, 4 of 5')
  expect(root.querySelector('ol')).toBeNull()
  // Not only a red segment: which one, and why, and the way there.
  expect(text(root.querySelector('.ui-steps__wrong'))).toBe('Tax settings, Failed The number is not valid')
  root.querySelector<HTMLButtonElement>('.ui-steps__wrong button')!.click()
  expect(went.splice(0)).toEqual(['tax'])
  brief.click()
  await settle()
  expect(brief.getAttribute('aria-expanded')).toBe('true')
  const line = root.querySelector<HTMLButtonElement>('ol button')!
  line.focus()
  line.click()
  await settle()
  expect(went).toEqual(['company'])
  expect(root.querySelector('ol')).toBeNull()
  expect(document.activeElement).toBe(brief)
})

test('compact: a picture with a name, nothing to press', async () => {
  const { root } = mount(Steps as Component, () => ({ steps: steps.slice(3), label: 'SO-10421', compact: true }))
  await settle()
  expect(root.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('SO-10421: People, 1 of 2')
  expect(root.querySelector('button, ol')).toBeNull()
})

test('compact: what is wrong elsewhere is in the name', async () => {
  const { root } = mount(Steps as Component, () => ({ steps, label: 'SO-10421', compact: true }))
  await settle()
  expect(root.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('SO-10421: People, 4 of 5, Tax settings, Failed')
})

test('as a list every step stands there with its sign, however narrow its place is', async () => {
  wide(220)
  const { root } = mount(Steps as Component, () => ({ steps, label: 'First set-up', list: true }))
  await settle()
  expect(root.querySelector('.ui-steps__brief')).toBeNull()
  expect(root.querySelectorAll('li .ui-steps__sign')).toHaveLength(5)
  expect(root.querySelectorAll('.ui-steps__bar')).toHaveLength(0)
})
