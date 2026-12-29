// RecurrenceField mounted: what a change makes of the rule, what a rhythm remembers, days and times that
// are missing, the first day an interval counts from, and the dates under it. Monday, 28.12.2026, 10:30.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { mount, settle } from '../../../scripts/test/mount'
import { setClock } from '../../now'
import { ruleFor, type Recurrence } from './recurrence'
import RecurrenceField from './RecurrenceField.vue'
import WeekdayToggles from './WeekdayToggles.vue'

beforeEach(() => setClock(() => new Date(2026, 11, 28, 10, 30).getTime()))
afterEach(() => setClock())
const drawn = async (): Promise<void> => { await settle(); await Bun.sleep(2) }

async function field(start: Recurrence, props: Record<string, unknown> = {}) {
  const rule = ref(start)
  const { root } = mount(() => h('form', [h(RecurrenceField, { ...props, modelValue: rule.value, 'onUpdate:modelValue': (next: Recurrence) => (rule.value = next) }, () => h('output', 'in all'))]))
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
    [...root.querySelectorAll('button')].find((button) => (button.getAttribute('aria-label') ?? button.textContent)!.replaceAll('\u00A0', ' ').trim() === name)!.click()
    await drawn()
  }
  const day = async (value: number): Promise<void> => { root.querySelector<HTMLInputElement>(`[name="days"][value="${value}"]`)!.click(); await drawn() }
  return { root, rule, control, every, set, choose, press, day, sentence: () => root.querySelector('.ui-rule-dates__sentence')?.textContent?.replaceAll('\u00A0', ' '), dates: () => [...root.querySelectorAll('.ui-rule-dates__date')].map((date) => [...date.children].map((part) => part.textContent).filter(Boolean).join(' ').replaceAll('\u00A0', ' ')) }
}

const weekdays: Recurrence = { every: 'week', days: [1, 2, 3, 4, 5], times: ['09:30'] }

test('the sentence and the next dates say what the fields mean', async () => {
  const { sentence, dates, day, rule, every } = await field(weekdays)
  expect(sentence()).toBe('Every weekday at 9:30 AM')
  expect(dates()).toEqual(['Tuesday, Dec 29 9:30 AM tomorrow', 'Wednesday, Dec 30 9:30 AM in 2 days', 'Thursday, Dec 31 9:30 AM in 3 days'])
  await every(/^week$/)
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

test('weekday is one word for Monday to Friday; "week" keeps the days and lets one choose them', async () => {
  const { rule, every, root, day, dates } = await field({ every: 'day', days: [], times: ['09:30'] })
  await every(/^weekday/)
  expect([rule.value, root.querySelectorAll('[name="days"], [name="interval"]').length]).toEqual([weekdays, 0])
  const next = dates()
  await every(/^week$/)
  expect([rule.value, dates()]).toEqual([weekdays, next])
  // One day off and on again: the days stay where they are pressed.
  await day(5)
  await day(5)
  expect([rule.value.days, root.querySelectorAll('[name="days"]:checked').length]).toEqual([[1, 2, 3, 4, 5], 5])
  await every(/^month$/)
  await every(/^week$/)
  expect(rule.value.days).toEqual([1, 2, 3, 4, 5])
})

test('every second week counts from a day, and the field says which', async () => {
  const { rule, set, root } = await field({ every: 'week', days: [1], times: [] }, { times: false })
  expect(root.querySelector('[name="from"]')).toBeNull()
  await set('interval', '2')
  expect(rule.value).toEqual({ every: 'week', days: [1], times: [], interval: 2, from: '2026-12-28', firstDay: 7 })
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
  await press('Add a time')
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
  await press('Add a time')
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
  await press('Add a day')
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
  expect(dates()).toEqual(['Friday, Jan 1, 2027 in 4 days', 'Monday, Feb 1, 2027', 'Monday, Mar 1, 2027 the last of 3'])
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

test('a number that is refused is no part of the rule: nothing is promised until it is right, or gone', async () => {
  const start: Recurrence = { every: 'month', interval: 3, days: [1], times: [], from: '2027-01-01', count: 8 }
  const { rule, root, control, set, every, sentence } = await field(start, { times: false, span: true })
  const plan = (): unknown[] => [sentence(), root.querySelector('output')?.textContent, root.querySelector('.ui-recurrence__open')?.textContent]
  const open = [undefined, undefined, 'Correct the number to see the next dates.']
  const whole = plan()
  expect(whole).toEqual(['Every 3 months on the 1st, from 01/01/2027, 8 times', 'in all', undefined])
  for (const text of ['120', '0', 'abc']) {
    await set('interval', text)
    expect([rule.value, plan(), control('interval').value, root.querySelector('form')!.checkValidity()]).toEqual([start, open, text, false])
  }
  // Emptied and left, it shows the number that holds.
  await set('interval', '')
  expect([rule.value, plan(), control('interval').value]).toEqual([start, whole, '3'])
  await set('count', '1200')
  expect([rule.value, plan(), control('count').value]).toEqual([start, open, '1,200'])
  await set('interval', '6')
  expect([rule.value.interval, plan()]).toEqual([6, open])
  await set('count', '4')
  expect(sentence()).toBe('Every 6 months on the 1st, from 01/01/2027, 4 times')
  // A rhythm without a distance takes the refused one along.
  await set('interval', '120')
  await every(/^weekday/)
  expect(sentence()).toStartWith('Every weekday, from')
})

test('switched off it says so, and keeps its dates', async () => {
  const { root, sentence, dates } = await field(weekdays, { off: true })
  expect(sentence()).toBe('Every weekday at 9:30 AM, off')
  expect(root.querySelector('.ui-rule-dates')!.hasAttribute('data-off')).toBe(true)
  expect(dates()[0]).toBe('Tuesday, Dec 29 9:30 AM')
})

test('a rule that is over has no more dates', async () => {
  const { root } = await field({ every: 'day', days: [], times: [], until: '2026-12-01' }, { times: false, span: true })
  expect(root.querySelector('.ui-rule-dates__none')!.textContent).toBe('No more dates.')
})

test('an end that cannot be taken stays with its sentence, and the rule does not go on for ever', async () => {
  const { root, rule, choose, set, sentence, control } = await field({ every: 'month', days: [1], times: [], from: '2027-01-01' }, { times: false, span: true })
  await choose('ends', 'On a day')
  await set('until', '12/31/2026')
  expect([control('until').value, control('until').validity.valid, control<HTMLSelectElement>('ends').selectedOptions[0]!.textContent!.trim()]).toEqual(['12/31/2026', false, 'On a day'])
  expect([rule.value.until, sentence(), root.querySelector('form')!.checkValidity()]).toEqual(['2028-01-01', undefined, false])
  await set('until', '')
  expect([rule.value.until, sentence(), root.querySelector('form')!.checkValidity()]).toEqual(['2028-01-01', undefined, false])
  await set('until', '06/30/2027')
  expect([rule.value.until, sentence()]).toEqual(['2027-06-30', 'On the 1st of every month, from 01/01/2027, until 06/30/2027'])
})

test('a first day that is needed and was emptied is asked for, not replaced', async () => {
  const { root, rule, set, sentence, control } = await field({ every: 'month', interval: 3, days: [1], times: [], from: '2027-01-01', count: 8 }, { times: false, span: true })
  await set('from', '')
  expect([rule.value.from, control('from').value, sentence(), root.querySelector('form')!.checkValidity()]).toEqual(['2027-01-01', '', undefined, false])
  await set('from', '02/01/2027')
  expect([rule.value.from, root.querySelector('form')!.checkValidity()]).toEqual(['2027-02-01', true])
})

test('without a time nothing is promised where times are asked for', async () => {
  const { root, set, sentence } = await field(weekdays)
  await set('time-1', '')
  expect([sentence(), root.querySelector('.ui-recurrence__open')!.textContent!.trim(), root.querySelector('output') === null]).toEqual([undefined, 'Set a time to see the next dates.', true])
})

test('two times on one day are one line, and the last date of all is told', async () => {
  const { dates } = await field({ every: 'week', interval: 2, days: [2, 5], times: ['06:30', '19:00'], from: '2026-12-28', count: 20 }, { span: true })
  expect(dates()).toEqual(['Tuesday, Dec 29 6:30 AM, 7:00 PM tomorrow', 'Friday, Jan 1, 2027 6:30 AM, 7:00 PM in 4 days', 'Tuesday, Jan 12, 2027 6:30 AM, 7:00 PM', 'Friday, Feb 26, 2027 6:30 AM, 7:00 PM the last of 20'])
})

test('a day of a month is chosen once, and February has no 30th', async () => {
  const { rule, press, control, choose } = await field({ every: 'month', days: [15], times: [] }, { times: false })
  await press('Add a day')
  expect(rule.value.days).toEqual([15, 1])
  const taken = [...control<HTMLSelectElement>('day-2').options].filter((option) => option.disabled).map((option) => option.textContent!.trim())
  expect([taken, control('day-1').getAttribute('aria-label'), control('day-2').getAttribute('aria-label')]).toEqual([['15th'], 'Which one, 1', 'Which one, 2'])
  await choose('weekday-1', 'Friday')
  await choose('weekday-2', 'Friday')
  expect(rule.value.days).toEqual([{ nth: 1, weekday: 5 }, { nth: 2, weekday: 5 }])
  const year = await field({ every: 'year', month: 1, days: [30], times: [] }, { times: false })
  await year.set('month', '2')
  expect([year.control<HTMLSelectElement>('day-1').selectedOptions[0]!.textContent!.trim(), year.sentence()]).toEqual(['last', 'Every year on the last day of February'])
  expect([...year.control<HTMLSelectElement>('day-1').options].slice(-2).map((option) => option.textContent!.trim())).toEqual(['28th', 'last'])
})

test('the clock of the place it runs in says what is over, and which clock it is', async () => {
  // 10:30 in the browser's zone; in Tokyo it is evening already, or the next day.
  const { root, dates } = await field({ every: 'day', days: [], times: ['12:00'] }, { zone: 'Asia/Tokyo' })
  const there = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tokyo', weekday: 'long', hour: 'numeric', hour12: false }).formatToParts(new Date(2026, 11, 28, 10, 30))
  const hour = Number(there.find(({ type }) => type === 'hour')!.value)
  expect(root.textContent).toContain('Japan')
  expect(dates()[0]!.endsWith(hour >= 12 ? 'tomorrow' : 'today')).toBe(true)
})

test('the first day of a rule outlives a change of its time', async () => {
  const { rule, set } = await field({ ...weekdays, from: '2027-01-04' })
  await set('time-1', '9:45')
  expect(rule.value).toEqual({ ...weekdays, times: ['09:45'], from: '2027-01-04' })
})

test('one this field set itself, to count from, goes with the counting', async () => {
  const { rule, set } = await field({ every: 'week', days: [2], times: ['09:30'] })
  await set('interval', '2')
  expect(rule.value.from).toBe('2026-12-28')
  await set('interval', '1')
  expect(rule.value.from).toBeUndefined()
})

test('the day the weeks of a rule begin on is not the one of the reader', async () => {
  // Without a word it is Monday; English would begin on Sunday.
  const start: Recurrence = { every: 'week', interval: 2, days: [1, 7], times: ['06:30', '19:00'], from: '2026-12-28' }
  const { root, rule, set } = await field(start)
  expect(root.querySelector<HTMLInputElement>('[name="days"]')!.value).toBe('1')
  await set('time-2', '19:15')
  expect(rule.value).toEqual({ ...start, times: ['06:30', '19:15'] })
})

test('who looks at another end finds the first one again', async () => {
  const { rule, choose } = await field({ every: 'month', interval: 3, days: [1], times: [], from: '2027-01-01', count: 8 }, { times: false, span: true })
  await choose('ends', 'On a day')
  expect([rule.value.count, rule.value.until]).toEqual([undefined, '2028-01-01'])
  await choose('ends', 'After a number')
  expect([rule.value.count, rule.value.until]).toEqual([8, undefined])
})

test('a first day after the last one is held back until they fit', async () => {
  const start: Recurrence = { every: 'month', days: [15, 30], times: [], from: '2027-01-01', until: '2027-12-31' }
  const { root, rule, set, sentence, control } = await field(start, { times: false, span: true })
  await set('from', '01/01/2028')
  expect([rule.value, sentence(), root.querySelector('output'), control('until').validity.valid]).toEqual([start, undefined, null, false])
  await set('until', '12/31/2028')
  expect([rule.value.from, rule.value.until]).toEqual(['2028-01-01', '2028-12-31'])
})

test('a first day that cannot be read does not begin the rule today', async () => {
  const { rule, set, sentence } = await field({ ...weekdays, from: '2027-01-04' })
  await set('from', '99.99.')
  expect([rule.value.from, sentence()]).toEqual(['2027-01-04', undefined])
})

test('the last day shows all its times', async () => {
  const { dates } = await field({ every: 'week', days: [2, 5], times: ['06:30', '19:00'], from: '2026-12-28', count: 8 }, { span: true })
  expect(dates().at(-1)).toBe('Friday, Jan 8, 2027 6:30 AM, 7:00 PM the last of 8')
})

test('a day chosen after the language changed makes the form whole again', async () => {
  const days = ref<number[]>([])
  let language!: { value: string }
  const { root } = mount(defineComponent(() => { language = useI18n().locale; return () => h('form', [h(WeekdayToggles, { modelValue: days.value, 'onUpdate:modelValue': (next: number[]) => { days.value = next } })]) }))
  await drawn()
  language.value = 'de'
  await drawn()
  days.value = [1]
  await drawn()
  expect(root.querySelector('form')!.checkValidity()).toBe(true)
})

test('what was looked at in one record is not offered in the next', async () => {
  const { rule, every, choose } = await field(weekdays, { span: true })
  await every(/^month$/)
  rule.value = { every: 'year', month: 12, days: [31], times: ['06:00'], count: 3, from: '2026-12-31' }
  await drawn()
  await every(/^week$/)
  expect(rule.value.days).toEqual([4])
  rule.value = weekdays
  await drawn()
  await choose('ends', 'After a number')
  expect(rule.value.count).toBe(12)
})

test('a first day that waited for the last one is taken with another end', async () => {
  const { rule, set, choose, control, dates } = await field({ every: 'month', interval: 3, days: [1], times: [], from: '2027-01-01', until: '2028-01-01' }, { times: false, span: true })
  await set('from', '04/01/2028')
  expect(rule.value.from).toBe('2027-01-01')
  await choose('ends', 'After a number')
  expect([control('from').value, rule.value.from, dates()[0]]).toEqual(['04/01/2028', '2028-04-01', 'Saturday, Apr 1, 2028'])
})

test('every second week, every week and back is the same second week', async () => {
  const start: Recurrence = { every: 'week', interval: 2, days: [1, 7], times: ['06:30'], from: '2026-12-28' }
  const { rule, set } = await field(start)
  await set('interval', '1')
  await set('interval', '2')
  // Without a word it begins on Monday, also for an American.
  expect(rule.value).toEqual(start)
})

test('a rule that goes beyond the days there are ends with them', async () => {
  const { dates } = await field({ every: 'year', interval: 99, month: 12, days: [31], times: [], from: '2027-01-01', count: 100 }, { times: false, span: true })
  expect(dates().at(-1)).toBe('Wednesday, Dec 31, 9947 the last of 81')
})

test('two days that a shorter month does not have are one day there', async () => {
  const { root, set } = await field({ every: 'month', days: [30], times: [] }, { times: false })
  const hint = (): string => root.querySelector('.ui-recurrence__hint')!.textContent!
  expect(hint()).toBe('A shorter month takes its last day.')
  await [...root.querySelectorAll('button')].find((button) => button.textContent!.includes('Add a day'))!.click()
  await drawn()
  await set('day-2', 'last')
  expect(hint()).toBe('In a shorter month they fall on its last day, which counts once.')
})

test('a time the clocks skip is said, and the last date keeps its words where there is no room', async () => {
  setClock(() => Date.UTC(2027, 2, 26, 12))
  const { root, dates } = await field({ every: 'day', days: [], times: ['02:30'], from: '2027-03-27', count: 3 }, { span: true, zone: 'Europe/Berlin' })
  expect(dates()).toEqual(['Saturday, Mar 27 2:30 AM tomorrow', 'Sunday, Mar 28 2:30 AM the clocks skip this time, in 2 days', 'Monday, Mar 29 2:30 AM the last of 3'])
  expect([...root.querySelectorAll('.ui-rule-dates__date')].map((date) => date.hasAttribute('data-told'))).toEqual([false, true, true])
})
