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
/** Yesterday at every time of the day: 30 hours ago is the day before in the small hours. */
const yesterday = hours(24.01)
const before: RouteStep[] = [
  { people: [{ name: 'Lena Ostrowski', answer: 'approved', at: yesterday, comment: 'It is in the budget.' }] },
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
  expect(text(turn)).toContain('Both must approve, 1 so far')
  expect(lines(turn?.querySelector('[data-turn]'))).toEqual(['Mira Hoffmann', 'Asked yesterday, due yesterday', 'Standing in for Henrik Falk: on holiday', 'Remind Mira Hoffmann'])
  expect(text(turn?.querySelector('[data-late]'))).toBe('due yesterday')
  expect(view.root.querySelectorAll('button')).toHaveLength(1)
  expect(text(view.root)).toContain('It is in the budget.')

  steps.value = before.map((step, index) => (index === 1 ? { people: step.people.map((person) => ({ ...person, answer: 'approved' as const, at: hours(0) })) } : step))
  await settle()
  expect(text(view.root.querySelector('[role="status"]'))).toBe('Step 3 of 3. Waiting for Ruth Zellmer, due yesterday')
  expect(text(view.root.querySelector('[aria-current="step"]'))).toContain('Ruth Zellmer')
})

test('a line that goes with an answer lets the people come up to their new places', async () => {
  const steps = ref(before)
  const view = mount(ApprovalRoute as Component, () => ({ steps: steps.value }))
  await settle()
  const route = view.root.querySelector<HTMLElement>('.ui-approval-route')!
  for (const [token, value] of [['--ui-motion', '1'], ['--ui-duration', '200ms']] as const) route.style.setProperty(token, value)
  const people = [...route.querySelectorAll<HTMLElement>('.ui-approval-route__person')]
  const went: unknown[] = []
  Object.assign(route, { getBoundingClientRect: () => ({ top: 0 }) })
  const { animate } = Element.prototype
  Element.prototype.animate = function (frames) {
    went.push([people.indexOf(this as HTMLElement), ...Object.values((frames as Keyframe[])[0]!)])
    return {} as Animation
  }
  for (const [index, person] of people.entries()) {
    // Everything under the line stands higher once it is on its way out.
    person.getBoundingClientRect = () => ({ top: 60 * index + (index > 0 && route.querySelector('.ui-approval-route__rule:not([class*="leave"])') ? 29 : 0) }) as DOMRect
    person.getAnimations = () => []
  }
  steps.value = before.map((step, index) => (index === 1 ? { people: step.people.map((person) => ({ ...person, answer: 'approved' as const, at: hours(0) })) } : step))
  await settle()
  Element.prototype.animate = animate
  // The last one is the line that says since when it is theirs.
  expect(went).toEqual([[1, '0 29px'], [2, '0 29px'], [3, '0 29px'], [-1, 0]])
})

test('sent back, the one who asked has it', async () => {
  const view = mount(ApprovalRoute as Component, () => ({ steps: [{ people: [{ name: 'Aylin Demir', answer: 'sentBack', at: hours(2), comment: 'The reading is missing.' }] }], askedBy: { name: 'Jonas Eide' } }))
  await settle()
  expect(lines(view.root.querySelector('[data-turn]'))).toEqual(['Jonas Eide', 'Sent back 2 hours ago by Aylin Demir'])
  expect(view.root.querySelector('[aria-current]')).toBeNull()
})

test('until when stands also while it is back with the one who asked, and nothing is said that is not known', async () => {
  const back = mount(ApprovalRoute as Component, () => ({ steps: [{ people: [{ name: 'Bo Li', answer: 'approved', at: hours(70) }] }, { people: [{ name: 'Aylin Demir', answer: 'sentBack' }] }], askedAt: hours(90), askedBy: { name: 'Jonas Eide' }, due: day(-2) }))
  const unknown = mount(ApprovalRoute as Component, () => ({ steps: [{ people: [{ name: 'Ruth Zellmer' }] }], due: day(1) }))
  await settle()
  expect(lines(back.root.querySelector('[data-turn]'))).toEqual(['Jonas Eide', 'Sent back by Aylin Demir, due 2 days ago'])
  expect(lines(unknown.root.querySelector('[data-turn]'))).toEqual(['Ruth Zellmer', 'due tomorrow'])
})

test('nobody has agreed where nobody was chosen', async () => {
  const none = await compact([])
  expect(none.button.getAttribute('aria-label')).toBe('No approver chosen yet')
  const later = await compact([{ people: [{ name: 'Bo Li', answer: 'approved', at: hours(9) }] }, { people: [] }])
  expect(later.button.getAttribute('aria-label')).toBe('Step 2 of 2. No approver chosen yet')
  later.button.click()
  await settle()
  expect(text(later.root.querySelector('[role="dialog"] [aria-current="step"]'))).toBe('No approver chosen yet')
  // Also with the one who asked, and it is late all the same.
  for (const steps of [[], [{ people: [] }]]) {
    const { root } = mount(ApprovalRoute as Component, () => ({ steps, askedBy: { name: 'Bo Li' }, due: day(-2) }))
    await settle()
    expect(text([...root.querySelectorAll('li')].at(-1))).toBe('No approver chosen yet, due 2 days ago')
    expect(text(root.querySelector('[role="status"]'))).toEndWith('No approver chosen yet, due 2 days ago')
  }
})

test('any one of them can answer: what is the same for all is said once, what is not at its person', async () => {
  const pool: RouteStep[] = [{ need: 'one', people: [{ name: 'Lena Ostrowski' }, { name: 'Jonas Eide', handedFrom: { name: 'Henrik Falk', at: hours(3) } }, { name: 'Bo Li', remindedAt: hours(2) }] }]
  const view = mount(ApprovalRoute as Component, () => ({ steps: pool, askedAt: hours(5 * 24) }))
  await settle()
  expect(text(view.root.querySelector('.ui-approval-route__rule'))).toBe('Any one of these 3 can approve. Asked 5 days ago')
  expect([...view.root.querySelectorAll('[data-turn]')].map(lines)).toEqual([['Lena Ostrowski'], ['Jonas Eide', 'Asked 3 hours ago', 'Standing in for Henrik Falk'], ['Bo Li', 'Reminded 2 hours ago']])
})

test('who took over has it since then, the other one of the step since it began; its title stays when it is done', async () => {
  const people = (answer?: 'approved') => [{ name: 'Tomasz Wrona', answer }, { name: 'Mira Hoffmann', answer, handedFrom: { name: 'Henrik Falk', at: hours(3) } }]
  const steps = ref<RouteStep[]>([{ title: 'Budget', people: people() }])
  const view = mount(ApprovalRoute as Component, () => ({ steps: steps.value, askedAt: hours(5 * 24) }))
  await settle()
  expect([...view.root.querySelectorAll('[data-turn]')].map((person) => lines(person)[1])).toEqual(['Asked 5 days ago', 'Asked 3 hours ago'])
  expect(text(view.root.querySelector('.ui-approval-route__rule'))).toBe('Budget: Both must approve')
  steps.value = [{ title: 'Budget', people: people('approved') }]
  await settle()
  expect(text(view.root.querySelector('.ui-approval-route__rule'))).toBe('Budget')
})

test('the row of a table says who has it when it was sent back, and only there late is a sign', async () => {
  const back: RouteStep[] = [{ people: [{ name: 'Bo Li', answer: 'approved', at: hours(9) }] }, { people: [{ name: 'Aylin Demir', answer: 'sentBack', at: hours(2) }] }]
  const view = mount(ApprovalRoute as Component, () => ({ compact: true, steps: back, askedBy: { name: 'Jonas Eide' }, due: day(-2) }))
  await settle()
  expect(view.root.querySelector('button[data-compact]')?.getAttribute('aria-label')).toBe('Step 2 of 2. Sent back by Aylin Demir. Waiting for Jonas Eide, due 2 days ago')
  expect([...view.root.querySelectorAll<HTMLElement>('.ui-route-face')].map((face) => face.dataset['state'])).toEqual(['late', 'approved', 'sentBack'])

  const pool: RouteStep[] = [{ people: [{ name: 'Lena Ostrowski' }, { name: 'Bo Li' }], need: 'one' }]
  const states = async (compact: boolean) => {
    const { root } = mount(ApprovalRoute as Component, () => ({ compact, steps: pool, askedBy: { name: 'Mira Hoffmann' }, askedAt: hours(200), due: day(-2) }))
    await settle()
    return [...root.querySelectorAll<HTMLElement>('.ui-route-face')].map((face) => face.dataset['state'])
  }
  expect(await states(true)).toEqual(['late', 'late'])
  expect(await states(false)).toEqual(['asked', 'waiting', 'waiting'])
})

test('the compact form is one button with the whole sentence as its name; a long route folds what is done', async () => {
  const done = (name: string): RouteStep => ({ people: [{ name, answer: 'approved', at: hours(9) }] })
  const view = mount(ApprovalRoute as Component, () => ({ compact: true, steps: [...['A', 'B', 'C', 'D', 'E'].map(done), { people: [{ name: 'Lena Ostrowski' }, { name: 'Bo Li' }], need: 'one' }, { people: [{ name: 'Ruth Zellmer' }] }] }))
  await settle()
  const picture = view.root.querySelector('button[data-compact]')
  expect(picture?.getAttribute('aria-label')).toBe('Step 6 of 7. Waiting for Lena Ostrowski or Bo Li')
  expect(text(picture?.querySelector('.ui-approval-route__hidden'))).toBe('4')
  expect(picture?.querySelectorAll('.ui-route-face')).toHaveLength(4)
})

const compact = async (steps: RouteStep[], props: Record<string, unknown> = {}) => {
  const { root } = mount(ApprovalRoute as Component, () => ({ compact: true, steps, ...props }))
  await settle()
  const button = root.querySelector<HTMLButtonElement>('button[data-compact]')!
  return { root, button, faces: [...button.querySelectorAll<HTMLElement>('.ui-route-face')].map((face) => face.dataset['state']) }
}

test('in a cell the one it hangs on is never the face that is left out, and a route that has just begun stays short', async () => {
  const yes = (name: string) => ({ name, answer: 'approved' as const, at: hours(9) })
  const crowd = await compact([{ people: [yes('Lena Ostrowski'), yes('Bo Li'), yes('Tomasz Wrona'), { name: 'Henrik Falk' }] }], { due: day(-1), askedAt: hours(80) })
  expect(crowd.faces).toEqual(['approved', 'approved', 'late'])
  expect(text(crowd.button)).toEndWith('+1')

  const long = await compact(['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name) => ({ people: [{ name }] })))
  expect(long.faces).toEqual(['waiting', 'next', 'next'])
  expect(text(long.button)).toEndWith('+4')
})

test('one of several was enough: it says that it is approved, not that all have', async () => {
  const { button } = await compact([{ need: 'one', people: [{ name: 'Lena Ostrowski', answer: 'approved', at: hours(9) }, { name: 'Bo Li' }] }])
  expect(button.getAttribute('aria-label')).toBe('Approval complete')
})

test('a press on the faces opens the whole route, for a finger and the keyboard, too', async () => {
  const { root, button } = await compact(before, { askedBy: { name: 'Bo Li' }, askedAt: hours(50), due: day(-1) })
  button.click()
  await settle()
  const card = root.querySelector('[role="dialog"]')
  expect(card?.getAttribute('aria-label')).toBe('Who has to approve')
  expect(text(card)).toContain('It is in the budget.')
  expect(text(card?.querySelector('[data-turn]'))).toContain('Mira Hoffmann')
})

test('taken back, the answers stay and it is nobody\'s turn, in the cell as well', async () => {
  const given = { steps: before, askedBy: { name: 'Bo Li' }, askedAt: hours(50), due: day(-1), withdrawnAt: hours(0) }
  const view = mount(ApprovalRoute as Component, () => given)
  await settle()
  expect(view.root.querySelector('[aria-current], [data-turn], [data-late]')).toBeNull()
  expect(text(view.root)).toContain('It is in the budget.')
  expect(text(view.root)).not.toContain('due')
  expect(text(view.root.querySelector('.ui-approval-route__withdrawn'))).toStartWith('Withdrawn ')
  const cell = mount(ApprovalRoute as Component, () => ({ ...given, compact: true }))
  await settle()
  expect(cell.root.querySelector('button')!.getAttribute('aria-label')).toStartWith('Withdrawn ')
  expect(cell.root.querySelectorAll('[data-state="waiting"], [data-state="late"]')).toHaveLength(0)
})
