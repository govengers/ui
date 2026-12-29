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

test('a check keeps the room of its second line when the next state comes without one', async () => {
  const { root, set } = await setup()
  const second = (key: string): string | undefined => root.querySelector(`[data-check="${key}"] .ui-check__text`)?.textContent
  expect([second('pallets'), second('ramp')]).toEqual(['Last seen in hall 2', undefined])
  set('pallets', { state: 'running', label: 'Looking for them', text: undefined })
  await settle()
  expect(second('pallets')).toBe('')
})

test('what needs a person stands open, what was fine is one line; a settled one keeps its place', async () => {
  const { root, set, settled, rows } = await setup()
  expect(rows()).toEqual(['pallets failed', 'ramp warning', 'straps open'])
  expect(text(root.querySelector('summary'))).toBe('2 checks passed')
  expect(rows('details li')).toEqual(['weight done', 'papers done'])
  expect(text(root.querySelector('.ui-checklist__count'))).toBe('2 still open, 1 warning')
  const lead = root.querySelector<HTMLElement>('[data-check="ramp"] a')!
  expect(lead.getAttribute('href')).toBe('/driver')
  lead.click()
  expect(settled).toEqual([])

  const scan = root.querySelector<HTMLElement>('[data-check="pallets"] button')!
  scan.focus()
  scan.click()
  expect(settled).toEqual(['pallets'])
  set('pallets', { state: 'done', label: 'All 14 pallets are scanned', text: undefined })
  await settle()
  expect(rows()).toEqual(['pallets done', 'ramp warning', 'straps open'])
  expect(text(root.querySelector('[role="status"]'))).toBe('All 14 pallets are scanned: Done. 1 still open, 1 warning')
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
  // The warning is still there, and one may go on.
  expect(text(root.querySelector('.ui-checklist__count'))).toBe('1 warning')
})

// On a phone the "Undo" of the page before lay over the box one was sent to.
test('what is in the way comes to the middle when something lies over it, and stays when it is in sight', async () => {
  const { root, toFirst } = await setup()
  const row = root.querySelector<HTMLElement>('[data-check="pallets"]')!
  const blocks: unknown[] = []
  row.scrollIntoView = (how) => { blocks.push((how as ScrollIntoViewOptions).block) }
  const real = document.elementFromPoint
  try {
    for (const top of [row.querySelector('button'), document.body]) {
      document.elementFromPoint = () => top
      await toFirst()
    }
  } finally { document.elementFromPoint = real }
  expect(blocks).toEqual(['nearest', 'center'])
})

test('who wanted to go on sees why not, until nothing is in the way any more', async () => {
  const { root, set, toFirst } = await setup()
  const count = () => root.querySelector<HTMLElement>('.ui-checklist__count > span')!
  expect(count().dataset['stopped']).toBeUndefined()
  await toFirst()
  await settle()
  expect([text(count()), count().dataset['stopped']]).toEqual(['2 still open', 'true']) // and not the warning beside it
  set('pallets', { state: 'done' })
  await settle()
  expect(count().dataset['stopped']).toBe('true')
  set('straps', { state: 'done' })
  await settle()
  expect(count().dataset['stopped']).toBeUndefined()
})

test('what is not known yet, or could not be read, stands in the way', async () => {
  const waiting = await setup({ checks: [], loading: true })
  expect(await waiting.toFirst()).toBe(true)
  await settle()
  expect(text(waiting.root.querySelector('[role="status"]'))).toBe('Still checking')

  let again = 0
  const failed = await setup({ checks: [], error: 'The checks could not be loaded.', onRetry: () => { again += 1 } })
  expect(text(failed.root)).toContain('The checks could not be loaded.')
  expect(await failed.toFirst()).toBe(true)
  expect(text(document.activeElement)).toBe('Retry')
  ;(document.activeElement as HTMLElement).click()
  expect(again).toBe(1)
  expect(await (await setup({ checks: [] })).toFirst()).toBe(false)

  // Read again and failed: the checks of before are not in sight, nor meant.
  const folded = await setup({ compact: true, error: 'The checks could not be loaded.' })
  expect(await folded.toFirst()).toBe(true)
  expect(folded.root.querySelector('details')?.open).toBe(true)
  expect(text(document.activeElement)).toBe('Retry')
})

test('no error is also an empty one, as useSubmit has it', async () => {
  const { root, toFirst } = await setup({ checks: [before[2]!], error: '' })
  expect(await toFirst()).toBe(false)
  expect(text(root.querySelector('summary'))).toBe('Checked, all is well')
})

test('read again, the checks stay with the focus in them, and nobody goes on before it is known', async () => {
  const loading = ref(false)
  let list: { toFirst(): Promise<boolean> } | null = null
  const { root } = mount((() => h(Checklist as Component, { ref: (found: unknown) => { list = found as typeof list }, title: 'Before', checks: before, loading: loading.value })) as Component)
  await settle()
  const scan = root.querySelector<HTMLElement>('[data-check="pallets"] button')!
  scan.focus()
  loading.value = true
  await settle()
  expect(document.activeElement).toBe(scan)
  expect([text(root.querySelector('.ui-checklist__count')), root.querySelectorAll('.ui-checklist__loading').length]).toEqual(['Still checking', 0])
  expect(await list!.toFirst()).toBe(true)
})

test('another record starts without the sentence that was said for the last one', async () => {
  const title = ref('Delivery 2188')
  let list: { toFirst(): Promise<boolean> } | null = null
  const { root } = mount((() => h(Checklist as Component, { ref: (found: unknown) => { list = found as typeof list }, title: title.value, checks: [before[4]!] })) as Component)
  await settle()
  await list!.toFirst()
  await settle()
  expect(root.querySelector('[data-check="straps"] [role="alert"]')).not.toBeNull()
  title.value = 'Delivery 2189'
  await settle()
  expect(root.querySelector('[data-check="straps"] [role="alert"]')).toBeNull()
})

test('what was left out has not passed', async () => {
  const folded = async (...states: Check['state'][]): Promise<string> => text((await setup({ checks: states.map((state, index): Check => ({ key: `${index}`, label: state, state })) })).root.querySelector('summary'))
  expect(await folded('done', 'skipped')).toBe('1 check passed, 1 skipped')
  expect(await folded('skipped')).toBe('1 skipped')
  expect(await folded('done', 'done')).toBe('All 2 checks passed')
  const { root } = await setup({ compact: true, checks: ['a', 'b'].map((key): Check => ({ key, label: key, state: 'skipped' })) })
  expect([root.querySelector<HTMLElement>('.ui-checklist__sign')?.dataset['state'], text(root.querySelector('.ui-checklist__count'))]).toEqual(['skipped', '2 skipped'])
})

test('a box has what belongs to it under it, too', async () => {
  const { root } = mount(Checklist as Component, () => ({ title: 'Before', checks: before }), { detail: ({ check }: { check: Check }) => (check.manual ? h('a', { href: '#how' }, 'How to do it') : []) } as never)
  await settle()
  expect(text(root.querySelector('[data-check="straps"] .ui-check__more'))).toBe('How to do it')
})

test('groups: each with its own, one that is fine is a line with its name', async () => {
  const checks: Check[] = [
    { key: 'lines', group: 'Bank', label: 'Every line has its document', state: 'done' }, { key: 'hours', group: 'Invoices', label: '6.5 hours are not billed', state: 'failed' },
    { key: 'balance', group: 'Bank', label: 'The balance is right', state: 'done' }, { key: 'sent', group: 'Invoices', label: 'All drafts are sent', state: 'done' },
  ]
  const { root } = await setup({ checks })
  expect([...root.querySelectorAll('summary')].map(text)).toEqual(['Bank2 checks passed', '1 check passed'])
  expect([...root.querySelectorAll('.ui-checklist__all > ul')].map((list) => list.getAttribute('aria-label'))).toEqual(['Invoices'])
  expect(text(root.querySelector('.ui-checklist__count'))).toBe('1 still open')
})

test('another title is another list: what was open for the last one is folded; all well is said once', async () => {
  const [title, checks] = [ref('Truck 1'), ref<Check[]>([{ key: 'weight', label: 'Too heavy', state: 'failed' }, { key: 'papers', label: 'Printed', state: 'done' }])]
  const { root } = mount(Checklist as Component, () => ({ title: title.value, checks: checks.value }))
  await settle()
  title.value = 'Truck 2'
  checks.value = checks.value.map((check) => ({ ...check, state: 'done' }))
  await settle()
  expect(root.querySelectorAll('.ui-checklist__all > ul')).toHaveLength(0)
  expect(text(root.querySelector('summary'))).toBe('All 2 checks passed')
  expect(root.querySelector('.ui-checklist__count')).toBeNull()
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

test('a plan has one order, also when its steps carry a group; its compact line says how the step stands', async () => {
  const steps = (state: Check['state']): Check[] => [{ key: 'a', group: 'X', label: 'A', state: 'done' }, { key: 'b', group: 'Y', label: 'B', state }, { key: 'c', group: 'X', label: 'C', state: 'open' }]
  const { root, rows } = await setup({ plan: true, compact: true, checks: steps('running') })
  expect(rows()).toEqual(['a done', 'b running', 'c open'])
  const sign = (element: Element) => element.querySelector('summary [role="img"]')?.getAttribute('aria-label')
  expect(sign(root)).toBe('Running')
  expect(sign((await setup({ plan: true, compact: true, checks: steps('failed') })).root)).toBe('Failed')
})

test('what can be done with a step stands at its end, where the check has no way of its own', async () => {
  const { root } = mount(Checklist as Component, () => ({ title: 'Plan', plan: true, checks: [{ key: 'a', label: 'Read it', state: 'done' }, { key: 'b', label: 'Scan it', state: 'failed', action: 'Scan' }] }), { end: ({ check }: { check: Check }) => h('button', `Move ${check.key}`) })
  await settle()
  expect([...root.querySelectorAll('[data-check] button')].map(text)).toEqual(['Move a', 'Scan'])
})
