// The guided minute by script: pressed through the way the Tour does it, it shows the figures the
// specification promises, and Undo leads back to the morning it began with.
import { expect, test } from 'bun:test'
import { settle, until } from '../../../../scripts/test/mount'
import { resolveTarget } from '../../../../ui/agent/types'
import { openSample } from '../testing'
import type { Tables } from './data/model'
import { messages } from './messages'
import { loadOf, plan } from './rules/plan'
import { shortages } from './rules/shortages'
import { story } from './story'
import { enter, press } from './testing'
import type { Shown } from './world/calls'

const read = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const day = (date: string): string => new Date(`2027-${date}T12:00`).toISOString()

test('every sentence stands in both languages, and none is left over', () => {
  const { goal: _, ...sentences } = messages.en.erp.story
  expect(story.steps).toHaveLength(Object.keys(sentences).length)
  expect(Object.keys(messages.de.erp.story)).toEqual(Object.keys(messages.en.erp.story))
})

test('from five late orders to none, with the figures that were promised, and back', async () => {
  const { root, story: run, router, engine } = await openSample<Tables, Shown>('erp')
  const rows = (): string => JSON.stringify([engine.store.tables.sales, engine.store.tables.production, engine.store.tables.purchases, engine.store.tables.bins, engine.store.tables.transfers])
  const morning = rows()
  const late = (): [number, number] => {
    const all = engine.context.rows('sales').filter(({ state }) => state === 'late')
    return [all.length, all.reduce((sum, { total }) => sum + total, 0)]
  }
  const assembly = (): number[] => loadOf(engine.store.tables).filter(({ op, day: at }) => op === 'assemble' && (at === 10 || at === 11)).map(({ hours }) => hours)
  const seen: { late: [number, number]; assembly: number[]; earliest: string | null; title: string }[] = []

  await run!.start()
  for (let step = 1; step <= story.steps.length; step++) {
    await until(() => !run!.lost.value)
    expect([step, run!.current.value?.number, run!.lost.value]).toEqual([step, step, false])
    seen[step] = { late: late(), assembly: assembly(), earliest: engine.context.shown('sales', 'SO-4140').earliest, title: document.title }
    await run!.go()
    for (let turn = 0; turn < 300 && run!.current.value?.number === step; turn++) await new Promise((resolve) => setTimeout(resolve, 10))
    await settle(4)
  }
  expect(run!.done.value).toBe(true)

  // Three fixes, then the castors.
  expect([1, 3, 4, 7].map((step) => seen[step]!.late)).toEqual([[5, 46351.7], [5, 46351.7], [1, 5979], [0, 0]])
  expect(seen[1]!.earliest).toBe(day('02-04'))
  // What the fixes cost the hall, and one move that settles it.
  expect([8, 9].map((step) => seen[step]!.assembly)).toEqual([[26.8, 5.6], [10.8, 21.6]])
  expect(seen[9]!.earliest).toBe(day('02-01'))
  expect(engine.context.shown('sales', 'SO-4140')).toMatchObject({ status: 'confirmed', promised: day('02-01') })
  expect(engine.store.tables.production.at(-1)).toMatchObject({ id: 'MO-2219', order: 'SO-4140', quantity: 6 })
  expect(router.currentRoute.value.path).toBe('/sales/SO-4140')
  expect(document.title).toBe('SO-4140, Rimsdal Robotics - Stillage')
  expect(late()).toEqual([0, 0])
  // The last sentence says what the new order uses up, as the message does.
  expect(shortages(engine.store.tables, plan(engine.store.tables)).map(({ item }) => item)).toContain('LF-M10')

  const undo = (): Promise<void> => {
    root.querySelector<HTMLButtonElement>('.undo')!.click()
    return settle(8)
  }
  await undo()
  expect(engine.context.shown('sales', 'SO-4140').status).toBe('draft')
  expect(engine.store.tables.production.some(({ id }) => id === 'MO-2219')).toBe(false)
  for (let press = 0; press < 3; press++) await undo()
  expect(rows()).toBe(morning)
  expect(read(root.querySelector('.ui-app-shell__nav .ui-nav-entry__count'))).toBe('4')
}, 30_000)

test('the tour books the delivery it speaks of and no other, and says that an order can start only when it can', async () => {
  const [bookIn, booked] = [story.steps[5]!.target, story.steps[6]!.target]
  const { root, go } = await openSample<Tables, Shown>('erp', '/receiving/PO-3312')
  await settle(8)
  // Another truck, on its last item: its button books, too, and is not the one.
  await press(root.querySelector<HTMLElement>('.ui-pane-foot .go'))
  expect(root.querySelector('[data-action="bookReceipt"]')).not.toBeNull()
  expect(resolveTarget(bookIn)).toBeNull()
  await go('/receiving/PO-3318')
  expect(resolveTarget(bookIn)).not.toBeNull()
  // One castor of 60 frees nobody.
  await enter(root.querySelector<HTMLInputElement>('[name="count-CS-125"]')!, '1')
  await press(root.querySelector<HTMLElement>('[data-action="bookReceipt"]'))
  expect(root.querySelector('.goes')).not.toBeNull()
  expect(resolveTarget(booked)).toBeNull()
})
