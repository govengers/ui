// What a person takes from the list of applications: the prompt for the look on the screen, and every
// piece an application is made of.
import { join } from 'node:path'
import { afterAll, beforeAll, expect, mock, test } from 'bun:test'
import { nextTick, ref, type Component } from 'vue'
import { madeWith } from 'virtual:catalog'
import { mount } from '../../../../scripts/test/mount'
import { samples } from '../../samples'
import { mockAppearance } from '../appearance.mock'

const worn = ref('orchard')
const app = samples.find(({ id }) => id === 'accounting')!
let Row: Component
/** What is mocked stays so for the files after this one: they get the real one back. */
const frame = join(import.meta.dir, '..', 'guides', 'LiveView.vue')
let real: object
beforeAll(async () => {
  mockAppearance({ chosen: ref(true), dressOf: () => ({ look: worn.value, theme: 'auto', density: 'comfortable' }) })
  real = { ...(await import('../guides/LiveView.vue')) }
  mock.module(frame, () => ({ default: { render: () => null } }))
  Row = (await import('./AppRow.vue')).default
})
afterAll(() => { mock.module(frame, () => real) })

test('the prompt starts the project in the look that is shown, also after another one is chosen', async () => {
  const copied: string[] = []
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (text: string) => { copied.push(text); return Promise.resolve() } } })
  const view = mount(Row, () => ({ app }))
  const copy = [...view.root.querySelectorAll('button')].find((button) => button.textContent?.includes('prompt'))!
  copy.click()
  worn.value = 'signal'
  await nextTick()
  copy.click()
  expect(copied.map((text) => /copy\.mjs start (\w+)/.exec(text)?.[1])).toEqual(['orchard', 'signal'])
})

test('the pieces that are not named first are one press away', async () => {
  const view = mount(Row, () => ({ app }))
  const links = (): number => view.root.querySelectorAll('dd a:not([href*="accounting"])').length
  expect(links()).toBe(6)
  view.root.querySelector<HTMLButtonElement>('dd button')!.click()
  await nextTick()
  expect(links()).toBe(madeWith['accounting']!.length)
  // Whoever came by keys is at the first of the new ones, not behind them.
  expect(document.activeElement).toBe(view.root.querySelectorAll('dd a')[6]!)
})
