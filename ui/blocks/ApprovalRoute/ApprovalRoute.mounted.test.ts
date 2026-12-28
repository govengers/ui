// ApprovalRoute mounted: whose turn it is in words, not only in colour, and the same in one name for the cell.
import { expect, test } from 'bun:test'
import { h, ref, type Component } from 'vue'
import { mount, settle } from '../../../scripts/test/mount'
import ApprovalRoute from './ApprovalRoute.vue'
import type { RouteStep } from './route'

const hours = (n: number): string => new Date(Date.now() - n * 3_600_000).toISOString()
const day = (n: number): string => {
  const date = new Date()
  date.setDate(date.getDate() + n)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const before: RouteStep[] = [
  { people: [{ name: 'Lena Ostrowski', answer: 'approved', at: hours(30), comment: 'It is in the budget.' }] },
  { people: [{ name: 'Tomasz Wrona', answer: 'approved', at: hours(5) }, { name: 'Mira Hoffmann', handedFrom: { name: 'Henrik Falk', reason: 'on holiday' } }] },
  { people: [{ name: 'Ruth Zellmer' }] },
]
/** The words, one line per paragraph or button. */
const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const lines = (element: Element | null | undefined): string[] => [...element?.querySelectorAll('p, button') ?? []].map(text)

test('the person whose turn it is, since when, until when, and what can be done about it', async () => {
  const steps = ref(before)
  const view = mount(ApprovalRoute as Component, () => ({ steps: steps.value, askedBy: { name: 'Bo Li' }, askedAt: hours(50), due: day(-1) }), {
    actions: ({ person }: { person: { name: string } }) => h('button', `Remind ${person.name}`),
  })
  await settle()
  const turn = view.root.querySelector('[aria-current="step"]')
  expect(text(turn)).toContain('Both have to agree, 1 so far')
  expect(lines(turn?.querySelector('[data-turn]'))).toEqual(['Mira Hoffmann', 'Asked yesterday, due yesterday', 'In place of Henrik Falk: on holiday', 'Remind Mira Hoffmann'])
  expect(text(turn?.querySelector('[data-late]'))).toBe('due yesterday')
  expect(view.root.querySelectorAll('button')).toHaveLength(1)
  expect(text(view.root)).toContain('It is in the budget.')

  steps.value = before.map((step, index) => (index === 1 ? { people: step.people.map((person) => ({ ...person, answer: 'approved' as const, at: hours(0) })) } : step))
  await settle()
  expect(text(view.root.querySelector('[role="status"]'))).toBe('Step 3 of 3. Waits for Ruth Zellmer, due yesterday')
  expect(text(view.root.querySelector('[aria-current="step"]'))).toContain('Ruth Zellmer')
})

test('sent back, the one who asked has it', async () => {
  const view = mount(ApprovalRoute as Component, () => ({ steps: [{ people: [{ name: 'Aylin Demir', answer: 'sentBack', at: hours(2), comment: 'The reading is missing.' }] }], askedBy: { name: 'Jonas Eide' } }))
  await settle()
  expect(lines(view.root.querySelector('[data-turn]'))).toEqual(['Jonas Eide', 'Got it back 2 hours ago'])
  expect(view.root.querySelector('[aria-current]')).toBeNull()
})

test('the row of a table says who has it when it was sent back, and only there late is a sign', async () => {
  const back: RouteStep[] = [{ people: [{ name: 'Bo Li', answer: 'approved', at: hours(9) }] }, { people: [{ name: 'Aylin Demir', answer: 'sentBack', at: hours(2) }] }]
  const view = mount(ApprovalRoute as Component, () => ({ compact: true, steps: back, askedBy: { name: 'Jonas Eide' }, due: day(-2) }))
  await settle()
  expect(view.root.querySelector('[role="img"][data-compact]')?.getAttribute('aria-label')).toBe('Step 2 of 2. Sent back by Aylin Demir. Waits for Jonas Eide')
  expect([...view.root.querySelectorAll<HTMLElement>('.ui-route-face')].map((face) => face.dataset['state'])).toEqual(['waiting', 'approved', 'sentBack'])

  const pool: RouteStep[] = [{ people: [{ name: 'Lena Ostrowski' }, { name: 'Bo Li' }], need: 'one' }]
  const states = async (compact: boolean) => {
    const { root } = mount(ApprovalRoute as Component, () => ({ compact, steps: pool, askedBy: { name: 'Mira Hoffmann' }, askedAt: hours(200), due: day(-2) }))
    await settle()
    return [...root.querySelectorAll<HTMLElement>('.ui-route-face')].map((face) => face.dataset['state'])
  }
  expect(await states(true)).toEqual(['late', 'late'])
  expect(await states(false)).toEqual(['asked', 'waiting', 'waiting'])
})

test('the compact form is one picture with the whole sentence as its name; a long route folds what is done', async () => {
  const done = (name: string): RouteStep => ({ people: [{ name, answer: 'approved', at: hours(9) }] })
  const view = mount(ApprovalRoute as Component, () => ({ compact: true, steps: [...['A', 'B', 'C', 'D', 'E'].map(done), { people: [{ name: 'Lena Ostrowski' }, { name: 'Bo Li' }], need: 'one' }, { people: [{ name: 'Ruth Zellmer' }] }] }))
  await settle()
  const picture = view.root.querySelector('[role="img"][data-compact]')
  expect(picture?.getAttribute('aria-label')).toBe('Step 6 of 7. Waits for Lena Ostrowski or Bo Li')
  expect(text(picture?.querySelector('.ui-approval-route__hidden'))).toBe('4')
  expect(picture?.querySelectorAll('.ui-route-face')).toHaveLength(4)
})
