// Calendar mounted: the keys of the grid, a range in either order, days that cannot be chosen, the way
// to another year. The clock stands on Monday, 28.12.2026.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { ref } from 'vue'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import type { Day, Days } from '../dates'
import { setClock } from '../now'
import Calendar from './Calendar.vue'

beforeEach(() => setClock(() => new Date(2026, 11, 28, 10).getTime()))
afterEach(() => setClock())

const at = (view: Mounted, day: Day) => view.root.querySelector<HTMLButtonElement>(`[data-day="${day}"]`)
const focused = (): string | undefined => (document.activeElement as HTMLElement | null)?.dataset['day']
const title = (view: Mounted) => view.root.querySelector('.ui-calendar__zoom')!.textContent
async function open(props: Record<string, unknown> = {}): Promise<Mounted & { day: { value: Day | null }; range: { value: Partial<Days> } }> {
  const day = ref<Day | null>((props['modelValue'] as Day | undefined) ?? null)
  const range = ref<Partial<Days>>((props['range'] as Days | undefined) ?? {})
  const view = mount(Calendar, () => ({ ...props, modelValue: day.value, range: range.value, 'onUpdate:modelValue': (next: Day) => { day.value = next }, 'onUpdate:range': (next: Days) => { range.value = next } }))
  await settle(1)
  return { ...view, day, range }
}
async function press(view: Mounted, ...keys: string[]): Promise<void> {
  for (const each of keys) {
    const [name, shift] = each.startsWith('Shift+') ? [each.slice(6), true] : [each, false]
    key(document.activeElement!, name, { shiftKey: shift })
    await settle(1)
  }
}

test('one tab stop on today, and the keys walk through days, weeks, months and years', async () => {
  const view = await open()
  expect([...view.root.querySelectorAll('[data-day][tabindex="0"]')].map((each) => (each as HTMLElement).dataset['day'])).toEqual(['2026-12-28'])
  expect(at(view, '2026-12-28')!.getAttribute('aria-current')).toBe('date')
  at(view, '2026-12-28')!.focus()
  const seen: (string | undefined)[] = []
  // English: the week begins on Sunday, the 27th.
  for (const each of ['ArrowLeft', 'ArrowDown', 'End', 'Home', 'PageDown', 'Shift+PageUp', 'ArrowUp', 't']) {
    await press(view, each)
    seen.push(focused())
  }
  expect(seen).toEqual(['2026-12-27', '2027-01-03', '2027-01-09', '2027-01-03', '2027-02-03', '2026-02-03', '2026-01-27', '2026-12-28'])
  expect(view.root.querySelectorAll('[role="row"], tbody tr')).toHaveLength(6)
})

test('a press chooses; a day of the next month brings that month', async () => {
  const view = await open({ firstDay: 1 })
  at(view, '2027-01-05')!.click()
  await settle(1)
  expect([view.day.value, title(view)]).toEqual(['2027-01-05', 'January 2027'])
  expect(view.root.querySelector('[aria-selected="true"] button')!.getAttribute('aria-label')).toBe('Tuesday, January 5, 2027')
  // Typed or loaded elsewhere: it is on the screen.
  view.day.value = '2024-02-29'
  await settle(1)
  expect([title(view), at(view, '2024-02-29')!.dataset['chosen']]).toEqual(['February 2024', 'true'])
})

test('a day that is refused stays, says why and takes no press; the arrows end at the limits', async () => {
  const view = await open({ min: '2026-12-10', max: '2027-01-20', blocked: (day: Day) => (day === '2026-12-24' ? 'We are closed' : undefined), marks: (day: Day) => (day === '2026-12-30' ? { label: 'Delivery' } : undefined) })
  for (const day of ['2026-12-24', '2026-12-09']) at(view, day)!.click()
  await settle(1)
  expect(view.day.value).toBeNull()
  expect([at(view, '2026-12-24')!.getAttribute('aria-label'), at(view, '2026-12-09')!.getAttribute('aria-label'), at(view, '2026-12-30')!.getAttribute('aria-label')]).toEqual([
    'Thursday, December 24, 2026, We are closed', 'Wednesday, December 9, 2026, Not before 12/10/2026', 'Wednesday, December 30, 2026, Delivery',
  ])
  expect([at(view, '2026-12-24')!.dataset['blocked'], at(view, '2026-12-09')!.dataset['blocked']]).toEqual(['true', undefined])
  const [back, next] = ['Previous month', 'Next month'].map((name) => view.root.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`)!) as [HTMLButtonElement, HTMLButtonElement]
  expect([back.disabled, next.disabled]).toEqual([true, false])
  next.click()
  await settle(1)
  expect([back.disabled, next.disabled]).toEqual([false, true])
  // With the keys: never past the last day.
  at(view, '2027-01-18')!.focus()
  await press(view, 'PageDown')
  expect(focused()).toBe('2027-01-20')
})

test('a range: two presses in any order, Escape takes the first one back', async () => {
  const view = await open({ mode: 'range', months: 2 })
  at(view, '2027-01-06')!.click()
  await settle(1)
  expect(view.range.value).toEqual({})
  at(view, '2026-12-22')!.click()
  await settle(1)
  expect(view.range.value).toEqual({ from: '2026-12-22', to: '2027-01-06' })
  expect(view.root.querySelectorAll('td[aria-selected="true"]')).toHaveLength(16)

  at(view, '2026-12-01')!.click()
  at(view, '2026-12-01')!.focus()
  await settle(1)
  const escape = key(document.activeElement!, 'Escape')
  await settle(1)
  expect([escape.defaultPrevented, view.range.value]).toEqual([true, { from: '2026-12-22', to: '2027-01-06' }])
  expect(view.root.querySelectorAll('td[aria-selected="true"]')).toHaveLength(16)
  expect(key(document.activeElement!, 'Escape').defaultPrevented).toBe(false)
})

test('a range says how long it is, also while its beginning is out of sight', async () => {
  const view = await open({ mode: 'range', months: 2, range: { from: '2026-12-14', to: '2026-12-25' } })
  const line = () => view.root.querySelector('.ui-calendar__line')!.textContent
  expect([line(), view.root.querySelector('table')!.getAttribute('aria-multiselectable')]).toEqual(['12 days', 'true'])
  at(view, '2026-12-08')!.click()
  await settle(1)
  view.root.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click()
  await settle(1)
  view.root.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click()
  await settle(1)
  expect([at(view, '2026-12-08'), line()]).toEqual([null, 'From December 8. Choose the last day.'])
  at(view, '2027-02-10')!.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
  await settle(1)
  expect(line()!.replace(/\s/g, ' ')).toBe('Dec 8, 2026 – Feb 10, 2027, 65 days')
  // Not chosen yet: a frame, and nothing is said to be selected but the day that was pressed.
  expect([at(view, '2027-02-10')!.dataset['aimed'], view.root.querySelectorAll('[aria-selected="true"]').length]).toEqual(['true', 0])
})

test('an open end: everything before the last day belongs to it', async () => {
  const view = await open({ mode: 'range', range: { to: '2026-12-03' }, firstDay: 1 })
  expect([...view.root.querySelectorAll('td[aria-selected="true"] button')].map((each) => (each as HTMLElement).dataset['day'])).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'])
})

test('over the title to a day years away, and back to the days with Escape', async () => {
  const view = await open()
  view.root.querySelector<HTMLButtonElement>('.ui-calendar__zoom')!.click()
  await settle(2)
  const keyed = () => (document.activeElement as HTMLElement).dataset['key']
  expect(keyed()).toBe('2026-12')
  await press(view, 'ArrowRight')
  expect(keyed()).toBe('2027-01')
  view.root.querySelector<HTMLButtonElement>('.ui-calendar__up')!.click()
  await settle(2)
  expect([...view.root.querySelectorAll('[data-key]')].map((each) => each.textContent)).toEqual(Array.from({ length: 12 }, (_, index) => String(2020 + index)))
  await press(view, 'PageUp', 'Home')
  document.querySelector<HTMLButtonElement>('[data-key="2012"]')!.click()
  await settle(2)
  document.querySelector<HTMLButtonElement>('[data-key="2012-05"]')!.click()
  await settle(2)
  expect([title(view), focused(), view.day.value]).toEqual(['May 2012', '2012-05-01', null])

  view.root.querySelector<HTMLButtonElement>('.ui-calendar__zoom')!.click()
  await settle(2)
  expect(key(document.activeElement!, 'Escape').defaultPrevented).toBe(true)
  await settle(2)
  expect([view.root.querySelector('.ui-calendar__years'), focused()]).toEqual([null, '2012-05-01'])
})

test('the numbers of the weeks, with the week that begins on Sunday too', async () => {
  const numbers = (view: Mounted) => [...view.root.querySelectorAll('tbody th')].map((each) => each.textContent)
  expect(numbers(await open({ weekNumbers: true, firstDay: 1 }))).toEqual(['49', '50', '51', '52', '53', '1'])
  expect(numbers(await open({ weekNumbers: true, firstDay: 7 }))).toEqual(['49', '50', '51', '52', '53', '1'])
})

const stops = (view: Mounted) => [...view.root.querySelectorAll<HTMLElement>('[data-day][tabindex="0"]')].map((each) => each.dataset['day'])

test('there is one tab stop among the days, whatever month is on the screen', async () => {
  expect(stops(await open({ month: '2027-03' }))).toEqual(['2027-03-01'])
  expect(stops(await open({ month: '2027-03', min: '2027-03-10' }))).toEqual(['2027-03-10'])
  // A long range that begins before the months one sees: its end, else today.
  expect(stops(await open({ mode: 'range', months: 2, month: '2026-11', range: { from: '2026-01-01', to: '2026-12-31' } }))).toEqual(['2026-12-31'])
  expect(stops(await open({ mode: 'range', months: 2, month: '2026-11', range: { from: '2026-01-01', to: '2027-12-31' } }))).toEqual(['2026-12-28'])
})

test('the keys take over from a pointer that lies still', async () => {
  const view = await open({ mode: 'range' })
  for (const each of ['pointerover', 'pointermove']) at(view, '2026-12-08')!.dispatchEvent(new PointerEvent(each, { bubbles: true, pointerType: 'mouse' }))
  at(view, '2026-12-08')!.click()
  at(view, '2026-12-08')!.focus()
  await settle(1)
  await press(view, 'ArrowRight', 'ArrowRight')
  expect(view.root.querySelector('.ui-calendar__line')!.textContent).toContain('3 days')
})

test('after the second end the keys go on from where they are, and the range is told', async () => {
  const view = await open({ mode: 'range' })
  at(view, '2026-12-08')!.focus()
  at(view, '2026-12-08')!.click()
  await settle(1)
  at(view, '2026-12-18')!.focus()
  at(view, '2026-12-18')!.click()
  await settle(1)
  expect(view.range.value).toEqual({ from: '2026-12-08', to: '2026-12-18' })
  expect(view.root.querySelector('[role="status"]')!.textContent).toContain('11 days')
  await press(view, 'ArrowRight')
  expect(focused()).toBe('2026-12-19')
})

test('the arrows between years end at the limits, too', async () => {
  const view = await open({ min: '2026-12-01', max: '2027-04-30' })
  view.root.querySelector<HTMLButtonElement>('.ui-calendar__zoom')!.click()
  await settle(1)
  const arrow = (name: string) => view.root.querySelector<HTMLButtonElement>(`.ui-calendar__years [aria-label="${name}"]`)!
  expect([arrow('Previous year').disabled, arrow('Next year').disabled]).toEqual([true, false])
  arrow('Next year').click()
  await settle(1)
  expect([arrow('Previous year').disabled, arrow('Next year').disabled]).toEqual([false, true])
})

const click = async (view: Mounted, selector: string): Promise<void> => { view.root.querySelector<HTMLButtonElement>(selector)!.click(); await settle(1) }
const line = (view: Mounted): string => view.root.querySelector('.ui-calendar__line')!.textContent!.trim()

test('while the last day is looked for, the keyboard goes along with the pointer', async () => {
  const view = await open({ mode: 'range', month: '2027-01', months: 2 })
  at(view, '2027-01-12')!.focus()
  at(view, '2027-01-12')!.click()
  await settle(1)
  await press(view, 'ArrowDown')
  at(view, '2027-02-16')!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
  await settle(1)
  // Enter is a press of the day that has the focus.
  expect([line(view), focused()]).toEqual(['Jan 12 – Feb 16, 36 days', '2027-02-16'])
  await press(view, 'ArrowLeft')
  expect([line(view), focused()]).toEqual(['Jan 12 – Feb 15, 35 days', '2027-02-15'])
  // Nobody is on a day: the pointer takes no focus.
  view.root.querySelector<HTMLElement>('.ui-calendar__zoom')!.focus()
  at(view, '2027-02-20')!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
  await settle(1)
  expect([line(view), focused()]).toEqual(['Jan 12 – Feb 20, 40 days', undefined])
})

test('leaving the months of the year keeps the month that was looked at', async () => {
  const view = await open({ modelValue: '2027-01-08' })
  await click(view, '[aria-label="Next month"]')
  await click(view, '.ui-calendar__zoom')
  await press(view, 'Escape')
  expect([title(view), focused()?.slice(0, 7)]).toEqual(['February 2027', '2027-02'])
})

test('Today takes the keyboard along', async () => {
  const view = await open({ modelValue: '2026-12-17' })
  await click(view, '[aria-label="Next month"]')
  await click(view, '.ui-calendar__nav button')
  expect([title(view), focused()]).toEqual(['December 2026', '2026-12-28'])
})

test('a mark that all marked days have is explained at rest', async () => {
  const view = await open({ min: '2026-12-28', marks: (day: Day) => (day.endsWith('0') ? { label: 'Two technicians free', tone: 'success' } : undefined) })
  expect([line(view), view.root.querySelector('.ui-calendar__line .ui-calendar__mark')?.getAttribute('data-tone')]).toEqual(['Two technicians free', 'success'])
})

test('without a count nobody hears one', async () => {
  const view = await open({ mode: 'range', count: false })
  for (const day of ['2026-12-08', '2026-12-18']) { at(view, day)!.click(); await settle(1) }
  expect(view.root.querySelector('[role="status"]')!.textContent).toBe('Dec 8 – 18, 2026')
})

test('Escape takes the first end back from the arrows of the months, too', async () => {
  const view = await open({ mode: 'range' })
  at(view, '2026-12-08')!.click()
  await settle(1)
  const next = view.root.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  next.dispatchEvent(event)
  await settle(1)
  expect([event.defaultPrevented, view.root.querySelector('[data-chosen]'), line(view)]).toEqual([true, null, ''])
})

test('a first end that was closed meanwhile is no end of a range', async () => {
  const closed = ref('')
  const range = ref<Partial<Days>>({})
  const view = mount(Calendar, () => ({ mode: 'range', range: range.value, blocked: (day: Day) => (day === closed.value ? 'Full' : undefined), 'onUpdate:range': (next: Days) => { range.value = next } }))
  await settle(1)
  const click = async (day: Day): Promise<void> => { at(view, day)!.click(); await settle(1) }
  await click('2026-12-08')
  closed.value = '2026-12-08'
  await settle(1)
  await click('2026-12-10')
  expect(range.value).toEqual({})
  await click('2026-12-14')
  expect(range.value).toEqual({ from: '2026-12-10', to: '2026-12-14' })
})

test('the keyboard begins on the first day that can be chosen', async () => {
  const view = await open({ min: '2026-12-28', blocked: (day: Day) => (day < '2027-01-04' ? 'The van is full' : undefined) })
  expect([title(view), view.root.querySelector('[tabindex="0"][data-day]')!.getAttribute('data-day')]).toEqual(['January 2027', '2027-01-04'])
})

test('the last month there is, for a contract without an end', async () => {
  const view = await open({ modelValue: '9999-12-31', weekNumbers: true })
  const next = view.root.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!
  expect([title(view), at(view, '9999-12-31')!.dataset['chosen'], next.disabled, view.root.querySelectorAll('[data-day]').length]).toEqual(['December 9999', 'true', true, 34])
  at(view, '9999-12-31')!.focus()
  await press(view, 'ArrowDown')
  expect(focused()).toBe('9999-12-31')
  await click(view, '.ui-calendar__zoom')
  expect(view.root.querySelector<HTMLButtonElement>('[aria-label="Next year"]')!.disabled).toBe(true)
  const two = await open({ mode: 'range', months: 2, range: { from: '2026-12-28', to: '9999-12-31' }, month: '9999-12' })
  expect([...two.root.querySelectorAll('.ui-calendar__zoom')].map((each) => each.textContent)).toEqual(['November 9999', 'December 9999'])
})
