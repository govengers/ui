// PeriodPicker mounted: the arrows and their limits, what a closed month says, the keys in the panel
// over the edge of a year, a year that begins in April, and what it is compared with.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { key, mount, settle } from '../../../scripts/test/mount'
import { isShown, usePopovers } from '../../../scripts/test/popover'
import { setClock } from '../../now'
import type { Comparison, Period, PeriodMark } from './period'
import PeriodPicker from './PeriodPicker.vue'

beforeEach(() => setClock(() => new Date(2026, 11, 8, 9).getTime()))
afterEach(() => setClock())

/** Vue drops an event of the millisecond in which its listener was attached. */
const drawn = async (): Promise<void> => { await settle(); await Bun.sleep(2) }

async function picker(start: Period, props: Record<string, unknown> = {}) {
  const value = ref(start)
  const comparison = ref(props['comparison'] as Comparison | undefined)
  const { root } = mount(PeriodPicker, () => ({
    ...props, modelValue: value.value, comparison: comparison.value,
    'onUpdate:modelValue': (next: Period) => (value.value = next), 'onUpdate:comparison': (next: Comparison) => (comparison.value = next),
  }))
  await drawn()
  const buttons = () => [...root.querySelectorAll<HTMLButtonElement>('.ui-period-picker > .ui-button')]
  const trigger = root.querySelector<HTMLButtonElement>('.ui-period-picker__trigger')!
  const cell = (period: Period) => root.querySelector<HTMLButtonElement>(`[data-period="${period}"]`)
  const press = async (element: HTMLElement): Promise<void> => { element.click(); await drawn() }
  /** From the cell that has the tab stop: jsdom keeps the focus out of a closed popover. */
  const type = async (name: string): Promise<string | undefined> => {
    key(root.querySelector('[data-period][tabindex="0"]')!, name)
    await drawn()
    return root.querySelector<HTMLElement>('[data-period][tabindex="0"]')?.dataset['period']
  }
  return { root, value, comparison, trigger, cell, press, type, back: () => press(buttons()[0]!), on: () => press(buttons()[1]!), buttons, told: () => root.querySelector('[role="status"]')!.textContent }
}

const marks = (period: Period): PeriodMark | undefined => period < '2026-11' ? { label: 'Filed on 09.11.2026', closed: true } : period === '2026-11' ? { label: 'Due on Thursday', tone: 'warning' } : undefined

test('an arrow goes one month, says where it went, and stops at the last one', async () => {
  const { value, back, on, buttons, told, trigger } = await picker('2026-12', { max: '2026-12' })
  expect(told()).toBe('')
  expect(buttons()[1]!.disabled).toBe(true)
  await back()
  expect(value.value).toBe('2026-11')
  expect(told()).toBe('November 2026')
  await on()
  await on()
  expect(value.value).toBe('2026-12')
  expect(trigger.getAttribute('aria-label')).toBe('Period: December 2026')
  expect(buttons().map((button) => button.getAttribute('aria-label'))).toEqual(['Previous month', 'Next month'])
})

test('a closed month says so in the button and in the panel, and can still be opened', async () => {
  const { value, trigger, cell, press, root } = await picker('2026-11', { marks, label: 'Month of the return', kinds: ['month'] })
  expect(trigger.getAttribute('aria-label')).toBe('Month of the return: November 2026, Due on Thursday')
  await press(trigger)
  expect(cell('2026-10')!.getAttribute('aria-label')).toBe('October 2026, Filed on 09.11.2026, Closed')
  expect(cell('2026-Q4')).toBeNull()
  expect(root.querySelector('.ui-period-panel__line')!.textContent).toBe('Nov 2026Due on Thursday')
  await press(cell('2026-10')!)
  expect(value.value).toBe('2026-10')
  expect(trigger.getAttribute('aria-label')).toContain('Filed on 09.11.2026')
})

test('closed months are one ground, and only the chosen one has a lock', async () => {
  const { trigger, press, root } = await picker('2026-11', { marks: (period: Period) => (period.length === 7 && !period.includes('Q') ? marks(period) : undefined) })
  await press(trigger)
  const cells = (selector: string): (string | undefined)[] => [...root.querySelectorAll<HTMLElement>(`${selector} [data-period]`)].map((each) => each.dataset['period'])
  const locks = (): (string | undefined)[] => [...root.querySelectorAll('.ui-period-panel__mark:not([data-quiet]):has(svg)')].map((each) => each.closest<HTMLElement>('[data-period]')!.dataset['period'])
  expect(cells('[data-closed]')).toHaveLength(10)
  // A row ends at its quarter, which has no mark of its own.
  expect([cells('[data-begins]'), cells('[data-ends]'), locks()]).toEqual([['2026-01', '2026-04', '2026-07', '2026-10'], ['2026-03', '2026-06', '2026-09', '2026-10'], []])
  await press(root.querySelector<HTMLButtonElement>('[data-period="2026-08"]')!)
  await press(trigger)
  expect(locks()).toEqual(['2026-08'])
})

test('a quarter shows its months, and an arrow after it goes by quarters', async () => {
  const { value, trigger, cell, press, back, root } = await picker('2026-11')
  await press(trigger)
  await press(cell('2026-Q3')!)
  expect(value.value).toBe('2026-Q3')
  expect([...root.querySelectorAll('[data-within] > *')].map((each) => (each as HTMLElement).dataset['period'])).toEqual(['2026-07', '2026-08', '2026-09', '2026-Q3'])
  await back()
  expect(value.value).toBe('2026-Q2')
})

test('what lies outside the limits stays visible, says why, and does nothing', async () => {
  const { value, trigger, cell, press, root } = await picker('2026-11', { min: '2026-03', max: '2026-12' })
  await press(trigger)
  expect(cell('2026-02')!.getAttribute('aria-label')).toBe('February 2026, Not before March 2026')
  await press(cell('2026-02')!)
  expect(value.value).toBe('2026-11')
  expect(root.querySelector('.ui-period-panel__line')!.textContent).toBe('Feb 2026Not before March 2026')
  // A quarter that has begun counts.
  await press(cell('2026-Q1')!)
  expect(value.value).toBe('2026-Q1')
})

test('the keys go through months and quarters, and over the edge into the next year', async () => {
  const { trigger, press, type } = await picker('2026-11')
  await press(trigger)
  expect(await type('ArrowUp')).toBe('2026-08')
  expect(await type('End')).toBe('2026-Q3')
  expect(await type('ArrowRight')).toBe('2026-10')
  expect(await type('ArrowDown')).toBe('2026')
  expect(await type('ArrowDown')).toBe('2027-01')
  expect(await type('PageUp')).toBe('2026-01')
  expect(await type('ArrowLeft')).toBe('2025')
})

test('the keys stop at a limit', async () => {
  const { trigger, press, type } = await picker('2026-12', { kinds: ['month'], max: '2026-12' })
  await press(trigger)
  expect(await type('ArrowRight')).toBe('2026-12')
  expect(await type('PageDown')).toBe('2026-12')
})

test('a year that begins in April has the months of two', async () => {
  const { root, trigger, press, cell, value } = await picker('2026', { yearStarts: 4 })
  expect(trigger.getAttribute('aria-label')).toBe('Period: 2026/27')
  await press(trigger)
  const periods = [...root.querySelectorAll<HTMLElement>('[data-kind="month"]')].map((each) => each.dataset['period'])
  expect([periods[0], periods.at(-1)]).toEqual(['2026-04', '2027-03'])
  expect(cell('2026-Q4')!.getAttribute('aria-label')).toBe('Q4 2026/27')
  await press(cell('2027-02')!)
  expect(value.value).toBe('2027-02')
})

test('the comparison names the periods it would take, and follows the choice', async () => {
  const { root, trigger, press, comparison, cell } = await picker('2026-11', { comparison: 'none' })
  await press(trigger)
  const names = (): (string | null)[] => [...root.querySelectorAll('.ui-period-panel label')].map((each) => each.textContent!.trim())
  expect(names()).toEqual(['Nothing', 'Oct 2026', 'Nov 2025'])
  await press(root.querySelectorAll<HTMLInputElement>('.ui-period-panel input')[2]!)
  expect(comparison.value).toBe('year')
  expect(trigger.getAttribute('aria-label')).toBe('Period: November 2026, compared with Nov 2025')
  // The year before a year is the year before it: one choice, which is still the chosen one.
  await press(cell('2026')!)
  expect(names()).toEqual(['Nothing', '2025'])
  expect(root.querySelectorAll<HTMLInputElement>('.ui-period-panel input')[1]!.checked).toBe(true)
})

test('nothing is compared with a time before the first period', async () => {
  const { trigger, press, root } = await picker('2024-05', { min: '2024-05', comparison: 'previous' })
  expect(trigger.textContent).not.toContain('vs.')
  await press(trigger)
  expect([...root.querySelectorAll<HTMLInputElement>('.ui-period-panel input[type="radio"]')].map((radio) => radio.disabled)).toEqual([false, true, true])
})

test('the line speaks of where the keys are, not of where the pointer was left', async () => {
  const { trigger, press, cell, type, root } = await picker('2026-11', { marks, kinds: ['month'] })
  await press(trigger)
  const line = (): string => root.querySelector('.ui-period-panel__line')!.textContent!
  cell('2026-10')!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
  await drawn()
  expect(line()).toBe('Oct 2026Filed on 09.11.2026')
  await type('ArrowRight')
  expect(line()).toBe('Nov 2026Due on Thursday')
})

test('the running period is told, and a limit in the words of what is chosen', async () => {
  const { trigger, press, cell, root } = await picker('2025', { kinds: ['year'], max: '2026' })
  await press(trigger)
  expect([cell('2026')!.getAttribute('aria-current'), cell('2025')!.getAttribute('aria-current')]).toEqual(['date', null])
  expect(root.querySelector('.ui-period-panel__line')!.textContent).toBe('Not after 2026')
})

test('the line leaves the chosen month with its year, and the ground of closed months has its word', async () => {
  const { trigger, press, root } = await picker('2026-11', { marks, kinds: ['month'] })
  await press(trigger)
  const line = (): string => root.querySelector('.ui-period-panel__line')!.textContent!
  expect([line(), root.querySelector('.ui-period-panel__line .ui-period-panel__dot')!.getAttribute('data-tone')]).toEqual(['Nov 2026Due on Thursday', 'warning'])
  expect(root.querySelector('.ui-period-panel__legend')!.textContent!.trim()).toBe('Closed')
  await press(root.querySelector<HTMLElement>('[aria-label="Previous year"]')!)
  expect(line()).toBe('')
})

test('a comparison that cannot be is explained, and comes back', async () => {
  const { trigger, press, root, value } = await picker('2024-Q3', { min: '2024-05', comparison: 'previous' })
  await press(trigger)
  const field = (): string => root.querySelector('.ui-period-panel > .ui-field')!.textContent!
  expect(field()).toContain('Not compared with Q2 2024: it begins before May 2024.')
  // The step says it, too, to those who do not see that the button leaves it out.
  expect(trigger.getAttribute('aria-label')).toBe('Period: Q3 2024, Not compared with Q2 2024: it begins before May 2024.')
  value.value = '2024-Q4'
  await drawn()
  expect([field().includes('Not compared'), trigger.textContent!.includes('vs. Q3 2024')]).toEqual([false, true])
})

test('under a chosen quarter a closed month keeps its lock, and one before the books is no part of it', async () => {
  const { trigger, press, root, value } = await picker('2026-Q4', { marks: (period: Period) => (period.length === 7 && !period.includes('Q') ? marks(period) : undefined), min: '2026-05' })
  await press(trigger)
  const cells = (selector: string): (string | undefined)[] => [...root.querySelectorAll<HTMLElement>(`${selector} [data-period]`)].map((each) => each.dataset['period'])
  const locks = (): (string | undefined)[] => [...root.querySelectorAll('.ui-period-panel__mark:not([data-quiet]):has(svg)')].map((each) => each.closest<HTMLElement>('[data-period]')!.dataset['period'])
  expect([cells('[data-within]'), locks()]).toEqual([['2026-10', '2026-11', '2026-12', '2026-Q4'], ['2026-10']])
  value.value = '2026-Q2'
  await drawn()
  expect(cells('[data-within]')).toEqual(['2026-05', '2026-06', '2026-Q2'])
  expect(root.querySelector('.ui-period-panel__line')!.textContent).toBe('Q2 2026Not before May 2026')
  value.value = '2026-10'
  await drawn()
  expect(trigger.getAttribute('aria-label')).toBe('Period: October 2026, Filed on 09.11.2026, Closed')
})

describe('with a panel that opens', () => {
  usePopovers()
  test('open() of the page opens it and never closes it, a press on the button does both', async () => {
    const field = ref<InstanceType<typeof PeriodPicker> | null>(null)
    const view = mount(defineComponent(() => () => h(PeriodPicker, { ref: field, modelValue: '2026-12' })))
    const press = () => view.root.querySelector<HTMLButtonElement>('.ui-period-picker__trigger')!.click()
    const seen = []
    for (const act of [() => field.value!.open(), () => field.value!.open(), press, press]) {
      void act()
      await drawn()
      seen.push(isShown(view.root.querySelector('[popover]')!))
    }
    expect(seen).toEqual([true, true, false, true])
  })
})
