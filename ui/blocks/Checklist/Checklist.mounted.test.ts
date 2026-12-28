// Checklist mounted: nothing moves under the reader, and nobody presses a Button that does not say why.
import { expect, test } from 'bun:test'
import { h, ref, type Component } from 'vue'
import { mount, settle } from '../../../scripts/test/mount'
import Checklist from './Checklist.vue'
import type { Check } from './checklist'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const before: Check[] = [
  { key: 'pallets', label: 'Pallets 9 and 12 are not scanned', state: 'failed', text: 'Last seen in hall 2', action: 'Scan them' },
  { key: 'ramp', label: 'The truck is early', state: 'warning', action: 'Call the driver', to: '/driver' },
  { key: 'weight', label: 'The weight is within the limit', state: 'done' },
  { key: 'papers', label: 'The papers are printed', state: 'done' },
  { key: 'straps', label: 'I have looked at the straps', state: 'open', manual: true },
]
async function setup(props: Record<string, unknown> = {}) {
  const checks = ref(before)
  const settled: string[] = []
  let list: { toFirst(): Promise<boolean> } | null = null
  const view = mount((() => h(Checklist as Component, {
    ref: (found: unknown) => { list = found as typeof list },
    title: 'Before the truck leaves', checks: checks.value, ...props,
    onSettle: (key: string) => settled.push(key),
    onTick: (key: string, done: boolean) => set(key, { state: done ? 'done' : 'open' }),
  })) as Component)
  const set = (key: string, change: Partial<Check>): void => { checks.value = checks.value.map((check) => (check.key === key ? { ...check, ...change } : check)) }
  await settle()
  const rows = (selector = '.ui-checklist__all > .ui-checklist__list > li'): string[] => [...view.root.querySelectorAll<HTMLElement>(selector)].map(({ dataset }) => `${dataset['check']} ${dataset['state']}`)
  return { root: view.root, set, settled, rows, toFirst: () => list!.toFirst() }
}

test('what needs a person stands open, what was fine is one line; a settled one keeps its place', async () => {
  const { root, set, settled, rows } = await setup()
  expect(rows()).toEqual(['pallets failed', 'ramp warning', 'straps open'])
  expect(text(root.querySelector('summary'))).toBe('2 checks passed')
  expect(rows('details li')).toEqual(['weight done', 'papers done'])
  expect(text(root.querySelector('.ui-checklist__count'))).toBe('2 of 5 done')
  expect(root.querySelector('[data-check="ramp"] a')?.getAttribute('href')).toBe('/driver')

  const scan = root.querySelector<HTMLElement>('[data-check="pallets"] button')!
  scan.focus()
  scan.click()
  expect(settled).toEqual(['pallets'])
  set('pallets', { state: 'done', label: 'All 14 pallets are scanned', text: undefined })
  await settle()
  expect(rows()).toEqual(['pallets done', 'ramp warning', 'straps open'])
  expect(text(root.querySelector('[role="status"]'))).toBe('All 14 pallets are scanned: Done. 3 of 5 done')
  expect((document.activeElement as HTMLElement).dataset['check']).toBe('pallets') // its Button is gone

  set('weight', { state: 'failed', label: 'It weighs 400 kg too much' })
  await settle()
  expect(rows()).toEqual(['pallets done', 'ramp warning', 'weight failed', 'straps open'])
})

test('toFirst takes the person to what stands in the way, and asks for the box at the box', async () => {
  const { root, set, rows, toFirst } = await setup()
  expect(await toFirst()).toBe(true)
  expect((document.activeElement as HTMLElement).dataset['check']).toBe('pallets')
  set('pallets', { state: 'done' })
  await settle()
  expect(await toFirst()).toBe(true) // past the warning
  await settle()
  const box = root.querySelector<HTMLInputElement>('input[name="straps"]')!
  expect(document.activeElement).toBe(box)
  expect(text(root.querySelector('[data-check="straps"] [role="alert"]'))).toBe('Tick this to go on.')
  box.click()
  await settle()
  expect(rows().at(-1)).toBe('straps done')
  expect(root.querySelector('[data-check="straps"] [role="alert"]')).toBeNull()
  expect(await toFirst()).toBe(false)
})

test('a plan keeps every step in its order; compact it is one line with the step that counts', async () => {
  const steps: Check[] = [{ key: 'a', label: 'Read what changed', state: 'done' }, { key: 'b', label: 'Run the tests', state: 'running' }, { key: 'c', label: 'Write to all', state: 'skipped' }, { key: 'd', label: 'Ask for a review', state: 'open' }]
  const { root, rows, toFirst } = await setup({ plan: true, compact: true, checks: steps })
  expect(text(root.querySelector('.ui-checklist__now'))).toBe('Run the tests')
  expect(text(root.querySelector('.ui-checklist__count'))).toBe('1 of 3 done')
  expect(root.querySelector('details')?.open).toBe(false)
  expect(root.querySelector('ol')).not.toBeNull()
  expect(rows()).toEqual(['a done', 'b running', 'c skipped', 'd open'])
  await toFirst()
  expect(root.querySelector('details')?.open).toBe(true)
})
