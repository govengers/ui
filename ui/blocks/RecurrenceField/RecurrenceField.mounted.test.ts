// RecurrenceField mounted: what a change makes of the rule, what a rhythm remembers, days and times that
// are missing, the first day an interval counts from, and the dates under it. Monday, 28.12.2026, 10:30.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { h, ref } from 'vue'
import { mount, settle } from '../../../scripts/test/mount'
import { setClock } from '../../now'
import { ruleFor, type Recurrence } from './recurrence'
import RecurrenceField from './RecurrenceField.vue'

beforeEach(() => setClock(() => new Date(2026, 11, 28, 10, 30).getTime()))
afterEach(() => setClock())
const drawn = async (): Promise<void> => { await settle(); await Bun.sleep(2) }

async function field(start: Recurrence, props: Record<string, unknown> = {}) {
  const rule = ref(start)
  const { root } = mount(() => h('form', [h(RecurrenceField, { ...props, modelValue: rule.value, 'onUpdate:modelValue': (next: Recurrence) => (rule.value = next) })]))
  await drawn()
  const control = <T extends HTMLElement = HTMLInputElement>(name: string) => root.querySelector<T>(`[name="${name}"]`)!
  const set = async (name: string, value: string): Promise<void> => {
    const element = control<HTMLInputElement | HTMLSelectElement>(name)
    element.value = value
    element.dispatchEvent(new Event('input', { bubbles: true }))
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'blur', { bubbles: element instanceof HTMLSelectElement }))
    await drawn()
  }
  const choose = async (name: string, label: string): Promise<void> => {
    const select = control<HTMLSelectElement>(name)
    await set(name, [...select.options].find((option) => option.textContent!.trim().includes(label))!.value)
  }
  /** By the whole label: "week" is in "weekday". */
  const every = (label: RegExp): Promise<void> => set('every', [...control<HTMLSelectElement>('every').options].find((option) => label.test(option.textContent!.trim()))!.value)
  const press = async (name: string): Promise<void> => {
    [...root.querySelectorAll('button')].find((button) => (button.getAttribute('aria-label') ?? button.textContent)!.trim() === name)!.click()
    await drawn()
  }
  const day = async (value: number): Promise<void> => { root.querySelector<HTMLInputElement>(`[name="days"][value="${value}"]`)!.click(); await drawn() }
  return { root, rule, every, set, choose, press, day, sentence: () => root.querySelector('.ui-rule-dates__sentence')?.textContent, dates: () => [...root.querySelectorAll('.ui-rule-dates__date')].map((date) => [...date.children].map((part) => part.textContent).filter(Boolean).join(' ')) }
}

const weekdays: Recurrence = { every: 'week', days: [1, 2, 3, 4, 5], times: ['09:30'] }

test('the sentence and the next dates say what the fields mean', async () => {
  const { sentence, dates, day, rule } = await field(weekdays)
  expect(sentence()).toBe('Every weekday at 9:30 AM')
  expect(dates()).toEqual(['Tuesday, December 29 9:30 AM tomorrow', 'Wednesday, December 30 9:30 AM in 2 days', 'Thursday, December 31 9:30 AM in 3 days'])
  for (const value of [1, 3, 5]) await day(value)
  expect(rule.value).toEqual({ every: 'week', days: [2, 4], times: ['09:30'] })
  expect(sentence()).toBe('Every Tuesday and Thursday at 9:30 AM')
})

test('a rhythm comes back with the days it had', async () => {
  const { rule, every } = await field({ every: 'week', days: [2, 4], times: ['09:30'] })
  await every(/^month$/)
  expect(rule.value).toEqual({ every: 'month', days: [28], times: ['09:30'] })
  await every(/^year$/)
  expect(rule.value).toEqual({ every: 'year', month: 12, days: [28], times: ['09:30'] })
  await every(/^week$/)
  expect(rule.value).toEqual({ every: 'week', days: [2, 4], times: ['09:30'] })
})

test('weekday is Monday to Friday; from there "week" begins with one day', async () => {
  const { rule, every } = await field({ every: 'day', days: [], times: ['09:30'] })
  await every(/^weekday/)
  expect(rule.value).toEqual(weekdays)
  await every(/^week$/)
  expect(rule.value.days).toEqual([1])
})

test('every second week counts from a day, and the field says which', async () => {
  const { rule, set, root } = await field({ every: 'week', days: [1], times: [] }, { times: false })
  expect(root.querySelector('[name="from"]')).toBeNull()
  await set('interval', '2')
  expect(rule.value).toEqual({ every: 'week', days: [1], times: [], interval: 2, from: '2026-12-28' })
  expect([...root.querySelectorAll('.ui-field__label')].map((label) => label.textContent!.trim())).toEqual(['Every', 'On', 'From*'])
  await set('interval', '1')
  expect(rule.value).toEqual({ every: 'week', days: [1], times: [] })
})

test('without a day nothing is promised, and the form is not sent', async () => {
  const { root, sentence, day, rule } = await field({ every: 'week', days: [1], times: ['09:30'] })
  await day(1)
  expect(rule.value.days).toEqual([])
  expect(sentence()).toBeUndefined()
  expect(root.querySelector('[role="alert"]')!.textContent).toBe('Choose at least one day.')
  expect(root.querySelector('form')!.checkValidity()).toBe(false)
  await day(5)
  expect(root.querySelector('form')!.checkValidity()).toBe(true)
  expect(root.querySelector('[role="alert"]')).toBeNull()
})

test('another time is part of the rule once it is typed, and they go in their order', async () => {
  const { rule, press, set, root } = await field(weekdays)
  await press('Another time')
  expect(rule.value.times).toEqual(['09:30'])
  await set('time-2', '620')
  expect(rule.value.times).toEqual(['06:20', '09:30'])
  await press('Remove: 9:30 AM')
  expect(rule.value.times).toEqual(['06:20'])
  expect(root.querySelectorAll('.ui-rule-times input')).toHaveLength(1)
  await set('time-1', '')
  expect(rule.value.times).toEqual([])
  expect(root.querySelector('form')!.checkValidity()).toBe(false)
})

test('the same time twice is one date, and the field says so', async () => {
  const { rule, press, set, root } = await field(weekdays)
  await press('Another time')
  await set('time-2', '930')
  expect(rule.value.times).toEqual(['09:30'])
  expect(root.querySelector('.ui-rule-times')!.textContent).toContain('This time is there already.')
  await set('time-2', '1030')
  expect(root.querySelector('.ui-rule-times')!.textContent).not.toContain('This time is there already.')
})

test('the last Friday, the 30th with what happens in February, and a second day', async () => {
  const { rule, choose, press, sentence, root } = await field(ruleFor('month', '2026-12-30', []), { times: false })
  expect(root.querySelector('.ui-recurrence__hint')!.textContent).toBe('A shorter month takes its last day.')
  await choose('weekday-1', 'Friday')
  expect(rule.value.days).toEqual([{ nth: 1, weekday: 5 }])
  await choose('day-1', 'last')
  expect(sentence()).toBe('On the last Friday of every month')
  await choose('weekday-1', 'day')
  expect(rule.value.days).toEqual([31])
  await press('Another day')
  expect(rule.value.days).toEqual([31, 1])
  await press('Remove: last day')
  expect(rule.value.days).toEqual([1])
})

test('it ends on a day or after so many times', async () => {
  const { rule, choose, set, sentence, dates } = await field({ every: 'month', days: [1], times: [], from: '2027-01-01' }, { times: false, span: true, next: 4 })
  await choose('ends', 'After')
  expect(rule.value.count).toBe(12)
  await set('count', '3')
  expect(sentence()).toBe('On the 1st of every month, from 01/01/2027, 3 times')
  expect(dates()).toHaveLength(3)
  await choose('ends', 'On a day')
  expect(rule.value).toEqual({ every: 'month', days: [1], times: [], from: '2027-01-01', until: '2028-01-01' })
  await choose('ends', 'Never')
  expect(rule.value).toEqual({ every: 'month', days: [1], times: [], from: '2027-01-01' })
})

test('an end that the first day overtakes is said at once, and is quiet when it fits again', async () => {
  const { root, set } = await field({ every: 'month', days: [1], times: [], from: '2027-01-01', until: '2027-06-30' }, { times: false, span: true })
  const said = (): string => [...root.querySelectorAll('.ui-field [role="alert"], .ui-field__error')].map((each) => each.textContent!.trim()).join()
  expect(said()).toBe('')
  await set('from', '09/01/2027')
  expect(said()).not.toBe('')
  expect(root.querySelector('form')!.checkValidity()).toBe(false)
  await set('from', '02/01/2027')
  expect(said()).toBe('')
})

test('switched off it says so, and keeps its dates', async () => {
  const { root, sentence, dates } = await field(weekdays, { off: true })
  expect(sentence()).toBe('Every weekday at 9:30 AM, off')
  expect(root.querySelector('.ui-rule-dates')!.hasAttribute('data-off')).toBe(true)
  expect(dates()[0]).toBe('Tuesday, December 29 9:30 AM')
})

test('a rule that is over has no more dates', async () => {
  const { root } = await field({ every: 'day', days: [], times: [], until: '2026-12-01' }, { times: false, span: true })
  expect(root.querySelector('.ui-rule-dates__none')!.textContent).toBe('No more dates.')
})
