// The guided minute by script, with the figures it promises, on a desk and on a phone.
import { afterEach, expect, test } from 'bun:test'
import { until } from '../../../../scripts/test/mount'
import { recordOf } from './papers'
import { all, openView, text, wide, type Open } from './acting'

let restore: (() => void) | undefined
afterEach(() => restore?.())

/** What was said last: the one before may still be on its way out. */
const said = (): string => text([...document.querySelectorAll('.ui-toast__message')].at(-1))
/** The number beside an area of the frame. */
const count = (root: ParentNode, name: string): string => text(all('nav a', root).find((each) => text(each).startsWith(name)))

/** Does what a step asks for and waits for the next one. */
async function walk({ story, sample, context }: Open, seen: Record<number, () => void>): Promise<void> {
  const { length } = sample.story!.steps
  await story!.start()
  for (let step = 1; step <= length; step += 1) {
    await until(() => !story!.lost.value)
    expect([step, story!.lost.value]).toEqual([step, false])
    seen[step]?.()
    // Vue drops an event of the millisecond its listener was attached in.
    await new Promise((resolve) => setTimeout(resolve, 5))
    await story!.go()
    for (let turn = 0; turn < 800 && story!.current.value?.number === step; turn += 1) {
      // What comes by itself comes with the time.
      if (sample.story!.steps[step - 1]!.wait) context.clock.set(context.clock.now() + 1000)
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
  }
  expect(story!.done.value).toBe(true)
}

test('from an invoice that asks for too much to the record of what was destroyed', async () => {
  restore = wide(1440)
  const view = await openView('/retention')
  const { root, router, engine } = view
  const change = (): string => text(root.querySelector('.ui-diff__change[data-current]'))
  await walk(view, {
    1: () => { expect(text(root.querySelector('.ui-check[data-state="warning"]'))).toContain('€288.00 more than the offer'); expect(count(root, 'Desk')).toBe('Desk9') },
    3: () => expect(text(root.querySelector('.ui-page-sheet [data-mark="line-4"]'))).toContain('Labour'),
    5: () => expect(document.querySelector<HTMLTextAreaElement>('dialog[open] [name="reason"]')!.value).toBe('Offer overhaul compressor 2 says 19 h for Labour, the invoice 22 h. Please clear up the €288.00.'),
    6: () => { expect(text(root.querySelector('.decision, .asked'))).toContain('5 changes since version 3'); expect(count(root, 'Desk')).toBe('Desk8') },
    // What it asks to approve it has shown: all five stand in the list, and the last two are opened.
    7: () => { expect(change()).toMatch(/18,400.*19,136/); expect(all('.ui-diff__list li', root)).toHaveLength(5) },
    8: () => expect(change()).toContain('extend the lease once by five years'),
    9: () => expect(change()).toContain('solar modules'),
    10: () => { expect(count(root, 'Desk')).toBe('Desk7'); expect(said()).toContain('Marta') },
    11: () => expect(root.querySelector<HTMLInputElement>('#desk-file [name="nextInspection"]')!.value).toContain('2029'),
    12: () => expect(said()).toBe('Filed in Sites / Nordhafen'),
    13: () => expect(text(root.querySelector('[data-page="library"]'))).toMatch(/Next inspection ?8 Jan 2029.*Sites \/ Nordhafen/),
    15: () => expect(text(root.querySelector('.ui-page-header'))).toContain('2 of them are on hold'),
    17: () => expect(document.querySelector<HTMLInputElement>('dialog[open] [name="confirm"]')!.value).toBe('53'),
  })
  const made = engine.context.rows('documents').filter(({ type }) => type === 'record').at(-1)!
  expect(router.currentRoute.value.params['id']).toBe(made.id)
  expect(recordOf(made.paper)!.documents).toHaveLength(53)
  for (let turn = 0; turn < 100 && !text(root.querySelector('h1')).includes('2027-01'); turn += 1) await new Promise((resolve) => setTimeout(resolve, 10))
  expect(text(root.querySelector('h1'))).toBe('Record of destruction 2027-01')
}, 40_000)

test('filed into another folder than the one proposed, it is found where the guide goes', async () => {
  restore = wide(1440)
  const { root, go, engine, sample } = await openView('/desk')
  engine.context.update('documents', 'DOC-1192', { folder: 'contracts-suppliers', state: 'filed' })
  const { target, path } = sample.story!.steps.find((step) => 'selector' in step.target && step.target.selector?.includes('[data-page="library"]'))!
  await go(path!)
  expect(root.querySelector((target as { selector: string }).selector)).toBeTruthy()
})

test('with another document open the guide does not send that back or file it', async () => {
  restore = wide(1440)
  const { root, go, sample } = await openView('/desk?doc=DOC-1189')
  const found = (action: string): Element | null => root.querySelector((sample.story!.steps.find((step) => 'selector' in step.target && step.target.selector?.includes(action) && step.target.selector.includes('data-document'))!.target as { selector: string }).selector)
  expect(root.querySelector('[data-action="fileDocument"]')).toBeTruthy()
  expect(found('fileDocument')).toBeNull()
  await go('/desk?doc=DOC-1192')
  expect(found('fileDocument')).toBeTruthy()
  await go('/desk?doc=DOC-1186')
  expect(found('sendBackDocument')).toBeNull()
  await go('/desk?doc=DOC-1187')
  expect(found('sendBackDocument')).toBeTruthy()
})

test('the changes stand in a list only where the margins of the look leave the comparison the room for one', async () => {
  restore = wide(1024)
  const { sample } = await openView('/desk')
  const inList = (): boolean => sample.story!.steps.some(({ target }) => 'selector' in target && target.selector?.includes('.ui-diff__list'))
  const margin = document.head.appendChild(document.createElement('style'))
  try {
    margin.textContent = '.ui-page { padding: 24px; }'
    expect(inList()).toBe(true)
    margin.textContent = '.ui-page { padding: 40px; }'
    expect(inList()).toBe(false)
  } finally { margin.remove() }
})

test('where the pile is not beside the page', async () => {
  restore = wide(960)
  await walk(await openView('/'), {})
}, 40_000)

test('on a phone, where what belongs to a document covers its page', async () => {
  restore = wide(390)
  const view = await openView('/')
  await walk(view, {})
}, 40_000)
