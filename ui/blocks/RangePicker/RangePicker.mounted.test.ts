// RangePicker mounted: quick choices, two presses in the calendar, typing in either order, open ends, the
// address, the steps, midnight. The clock stands on Monday, 28.12.2026, 10:30.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import { isShown, usePopovers } from '../../../scripts/test/popover'
import FilterBar from '../../FilterBar/FilterBar.vue'
import { setClock } from '../../now'
import RangePanel from './RangePanel.vue'
import RangePicker from './RangePicker.vue'
import { anyTime, calendarRange, relativeRange, toQuery, type Comparison, type TimeRange } from './range'

const at = (year: number, month: number, day: number, hour: number, minute: number) => () => new Date(year, month, day, hour, minute).getTime()
beforeEach(() => setClock(at(2026, 11, 28, 10, 30)))
afterEach(() => setClock())

/** Vue drops an event of the millisecond its listener was attached in. */
async function drawn(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 2))
  await settle(1)
}

interface Open extends Mounted { range: { value: TimeRange }; comparison: { value: Comparison | undefined }; sent: string[]; router: Router }
async function open(props: Record<string, unknown> = {}, start: TimeRange = anyTime, address?: string): Promise<Open> {
  const range = ref<TimeRange>({ ...start })
  const comparison = ref(props['comparison'] as Comparison | undefined)
  const sent: string[] = []
  const ready = ref(false)
  let router!: Router
  const view = mount(defineComponent({
    setup() {
      router = useRouter()
      return () => (ready.value ? h(RangePicker, { ...props, modelValue: range.value, comparison: comparison.value, 'onUpdate:modelValue': (next: TimeRange) => { range.value = next; sent.push(toQuery(next)) }, 'onUpdate:comparison': (next: Comparison) => { comparison.value = next } }) : null)
    },
  }))
  await router.push(address ?? '/')
  ready.value = true
  await drawn()
  return { ...view, range, comparison, sent, router }
}
const trigger = (view: Mounted) => view.root.querySelector<HTMLButtonElement>('.ui-range-picker__trigger')!
async function panel(view: Mounted): Promise<void> {
  trigger(view).click()
  await drawn()
}
const day = (view: Mounted, text: string) => view.root.querySelector<HTMLButtonElement>(`[data-day="${text}"]`)!
/** Types and leaves. jsdom gives nothing in a closed popover the focus, and has no open one: the blur is said. */
async function type(view: Mounted, name: string, text: string): Promise<void> {
  const field = view.root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  field.dispatchEvent(new FocusEvent('blur'))
  await settle(1)
}
const fields = (view: Mounted) => ['from', 'to'].map((name) => view.root.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value)

test('the quick choices say their days, and one press takes them', async () => {
  const view = await open()
  await panel(view)
  const options = [...view.root.querySelectorAll<HTMLElement>('[role="option"]')]
  expect(options.map((option) => option.textContent!.replace(/\s/g, ' ').trim())).toEqual(['Any time', 'TodayDec 28', 'Last 7 daysDec 22 – 28', 'Last 30 daysNov 29 – Dec 28', 'This monthDec 1 – 31', 'Last monthNov 1 – 30', 'This quarterOct 1 – Dec 31', 'This year2026'])
  expect(options.map((option) => option.getAttribute('aria-selected')).indexOf('true')).toBe(0)
  options[4]!.click()
  await settle(1)
  expect([view.range.value, trigger(view).getAttribute('aria-label')]).toEqual([{ from: '2026-12-01', to: '2026-12-31', calendar: 'thisMonth' }, 'Time range: This month'])
  expect(fields(view)).toEqual(['12/01/2026', '12/31/2026'])
})

test('two presses make a range; after the first nothing has changed yet', async () => {
  const view = await open({}, calendarRange('thisMonth', '2026-12-28'))
  await panel(view)
  day(view, '2026-12-14').click()
  await settle(1)
  expect([view.sent, fields(view), view.root.querySelector<HTMLInputElement>('[name="to"]')!.placeholder]).toEqual([[], ['12/14/2026', ''], 'Last day'])
  expect(view.root.querySelector('[role="option"][aria-selected="true"]')).toBeNull()
  day(view, '2026-12-01').click()
  await settle(1)
  expect([view.sent, fields(view)]).toEqual([['2026-12-01..2026-12-14'], ['12/01/2026', '12/14/2026']])
})

test('typed: either side may stay open, a first day after the last one begins a new range', async () => {
  const view = await open()
  await panel(view)
  await type(view, 'to', '30.6.2026')
  expect([toQuery(view.range.value), trigger(view).textContent!.trim()]).toEqual(['..2026-06-30', 'Until 06/30/2026'])
  await type(view, 'from', '20.12.2026')
  expect([toQuery(view.range.value), fields(view)]).toEqual(['2026-12-20..', ['12/20/2026', '']])
  // The same the other way round: what was typed last stays as it was typed.
  await type(view, 'to', '1.3.2026')
  expect([toQuery(view.range.value), fields(view)]).toEqual(['..2026-03-01', ['', '03/01/2026']])
  await type(view, 'to', '')
  expect(toQuery(view.range.value)).toBe('')
})

test('a date without a year belongs to the other end, and the calendar shows it while it is typed', async () => {
  const view = await open({}, calendarRange('thisMonth', '2026-12-28'))
  await panel(view)
  const months = () => view.root.querySelector('.ui-calendar__zoom')!.textContent
  const field = view.root.querySelector<HTMLInputElement>('[name="from"]')!
  field.value = '3/1'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
  expect([view.sent, months(), day(view, '2026-03-01').dataset['chosen']]).toEqual([[], 'March 2026', 'true'])
  field.dispatchEvent(new FocusEvent('blur'))
  await settle(1)
  await type(view, 'to', '4/15')
  expect(view.sent).toEqual(['2026-03-01..2026-12-31', '2026-03-01..2026-04-15'])
  expect(view.root.querySelector('.ui-calendar__line')!.textContent).toBe('46 days')
  // Nothing chosen: a list is about what has been, as long as no `min` says that it is about what comes.
  view.range.value = { ...anyTime }
  await settle(1)
  await type(view, 'from', '3/1')
  expect(toQuery(view.range.value)).toBe('2026-03-01..')
})

test('it opens on the choice that holds, so Enter does not throw the range away', async () => {
  const view = await open({}, calendarRange('thisMonth', '2026-12-28'))
  await panel(view)
  const first = view.root.querySelector<HTMLElement>('[role="option"]')!
  // The Popover gives the focus to its first control when nothing in it asks for it.
  first.dispatchEvent(new FocusEvent('focus'))
  await settle(1)
  const stops = [...view.root.querySelectorAll<HTMLElement>('[role="option"]')].filter((option) => option.tabIndex === 0)
  expect(stops.map((option) => [option.dataset['range'], option.hasAttribute('autofocus') || option.autofocus])).toEqual([['thisMonth', true]])
})

test('Enter goes from field to field, and closes in the last one', async () => {
  const range = ref<TimeRange>({ ...anyTime })
  let closed = 0
  const view = mount(() => h(RangePanel, { modelValue: range.value, comparison: undefined, presets: [], minutes: false, required: false, months: 1, min: undefined, max: undefined, firstDay: undefined, onChoose: (next: TimeRange, done: boolean) => { range.value = next; closed += Number(done) } }))
  await drawn()
  const enter = async (name: string, text: string): Promise<void> => {
    const field = view.root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
    field.focus()
    field.value = text
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    const key = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    field.dispatchEvent(key)
    expect(key.defaultPrevented).toBe(true)
    await settle(1)
  }
  await enter('from', '3/1')
  expect([closed, (document.activeElement as HTMLInputElement).name]).toEqual([0, 'to'])
  await enter('to', '32/1')
  expect(closed).toBe(0)
  await enter('to', '4/15')
  expect([closed, toQuery(range.value)]).toEqual([1, '2026-03-01..2026-04-15'])
  // The old last day is offered, not taken: who meant another one types it.
  await enter('from', '2/1')
  expect([closed, toQuery(range.value), (document.activeElement as HTMLInputElement).name]).toEqual([1, '2026-02-01..2026-04-15', 'to'])
})

test('the cross clears and the keyboard stays; a report has nothing to clear and never loses its range', async () => {
  const view = await open({ label: 'Created' }, calendarRange('today', '2026-12-28'))
  view.root.querySelector<HTMLButtonElement>('.ui-range-picker__clear')!.click()
  await settle(1)
  expect([view.sent, document.activeElement === trigger(view), trigger(view).getAttribute('aria-label')]).toEqual([[''], true, 'Created: Any time'])
  const report = await open({ required: true }, { from: '2026-12-01', to: '' })
  await panel(report)
  expect([report.root.querySelector('.ui-range-picker__clear'), report.root.querySelector('[data-range="any"]')]).toEqual([null, null])
  await type(report, 'from', '')
  expect([report.sent, fields(report)]).toEqual([[], ['12/01/2026', '']])
})

test('steps go by the length of the range and end at the limits; the comparison follows', async () => {
  const view = await open({ steps: true, required: true, comparison: 'previous', max: '2026-12-28' }, calendarRange('thisMonth', '2026-12-28'))
  const [before, after] = ['The time before', 'The time after'].map((name) => view.root.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`)!) as [HTMLButtonElement, HTMLButtonElement]
  expect([after.disabled, trigger(view).getAttribute('aria-label')]).toEqual([true, 'Time range: This month, compared with Nov 2026'])
  before.click()
  await settle(1)
  before.click()
  await settle(1)
  // At first the month that is not over is cut to its limit.
  expect([view.sent, after.disabled, trigger(view).getAttribute('aria-label')]).toEqual([['thisMonth', '2026-11-01..2026-11-30', '2026-10-01..2026-10-31'], false, 'Time range: October 2026, compared with Sep 2026'])
  await panel(view)
  view.root.querySelectorAll<HTMLInputElement>('input[type="radio"]')[2]!.click()
  await settle(1)
  expect(view.comparison.value).toBe('year')
})

test('to the minute: a time makes moments of the days, a last day without one ends at midnight', async () => {
  const view = await open({ granularity: 'minute' }, relativeRange('-1h'))
  await panel(view)
  expect([fields(view), view.root.querySelector<HTMLInputElement>('[name="fromTime"]')!.value.replace(/\s/g, ' ')]).toEqual([['12/28/2026', ''], '9:30 AM'])
  await type(view, 'to', '28.12.')
  expect(view.range.value).toEqual({ from: new Date(2026, 11, 28, 9, 30).toISOString(), to: new Date(2026, 11, 29).toISOString() })
  expect(fields(view)).toEqual(['12/28/2026', '12/28/2026'])
  await type(view, 'toTime', '1145')
  expect(view.range.value.to).toBe(new Date(2026, 11, 28, 11, 45).toISOString())
  await type(view, 'fromTime', '')
  await type(view, 'toTime', '')
  expect(view.range.value).toEqual({ from: '2026-12-28', to: '2026-12-28' })
})

test('the address names the range, under a name of its own', async () => {
  const view = await open({ syncQuery: 'due' }, anyTime, '/?due=thisMonth&page=2')
  expect(view.range.value).toEqual({ from: '2026-12-01', to: '2026-12-31', calendar: 'thisMonth' })
  await panel(view)
  view.root.querySelector<HTMLButtonElement>('[data-range="lastMonth"]')!.click()
  await settle(2)
  expect(view.router.currentRoute.value.query).toEqual({ due: 'lastMonth', page: '2' })
  await view.router.push('/?due=2026-12-01..2026-12-14')
  await settle(1)
  expect(view.range.value).toEqual({ from: '2026-12-01', to: '2026-12-14' })
  view.root.querySelector<HTMLButtonElement>('.ui-range-picker__clear')!.click()
  await settle(2)
  expect(view.router.currentRoute.value.query).toEqual({})
  await view.router.push('/?due=any')
  expect(view.range.value).toEqual({ ...anyTime })
  // The way back brings it again, and the link of the menu, which names none, takes it away.
  await view.router.push('/?due=lastMonth')
  await view.router.push('/')
  await settle(1)
  expect(view.range.value).toEqual({ ...anyTime })
})

test('a name goes along with the days: after midnight today is another day', async () => {
  // Kept as a word somewhere, without its days.
  const view = await open({}, { from: '', to: '', calendar: 'today' })
  expect(view.range.value).toEqual({ from: '2026-12-28', to: '2026-12-28', calendar: 'today' })
  setClock(at(2026, 11, 29, 0, 1))
  await settle(1)
  expect(view.range.value).toEqual({ from: '2026-12-29', to: '2026-12-29', calendar: 'today' })
})

test('a report keeps its range while something is typed that cannot be taken, or only one end', async () => {
  const view = await open({ required: true }, calendarRange('lastMonth', '2026-12-28'))
  await panel(view)
  await type(view, 'from', '02/30/2026')
  expect([view.sent, fields(view), view.root.querySelector<HTMLInputElement>('[name="from"]')!.validity.valid]).toEqual([[], ['02/30/2026', '11/30/2026'], false])
  await type(view, 'from', '12/10/26')
  expect([view.sent, fields(view)]).toEqual([[], ['12/10/2026', '']])
  await type(view, 'to', '12/12')
  expect([view.sent, fields(view)]).toEqual([['2026-12-10..2026-12-12'], ['12/10/2026', '12/12/2026']])
  await type(view, 'to', '')
  expect(view.sent).toHaveLength(1)
  // Closed like that and opened again, it shows the range that holds.
  await panel(view)
  expect(fields(view)).toEqual(['12/10/2026', '12/12/2026'])
})

test('Escape takes the first end back in the fields, too', async () => {
  const view = await open({}, calendarRange('thisMonth', '2026-12-28'))
  await panel(view)
  day(view, '2026-12-10').click()
  await settle(1)
  expect(fields(view)).toEqual(['12/10/2026', ''])
  day(view, '2026-12-10').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle(1)
  expect([fields(view), view.sent]).toEqual([['12/01/2026', '12/31/2026'], []])
})

test('no quick choice and no address leads past the limits', async () => {
  const props = { min: '2026-12-28', presets: ['yesterday', 'today', 'thisMonth'], syncQuery: 'due' }
  const view = await open(props, anyTime, '/?due=2026-12-01..2027-01-10')
  expect(view.sent).toEqual(['2026-12-28..2027-01-10'])
  await panel(view)
  const options = [...view.root.querySelectorAll<HTMLElement>('[role="option"]')]
  expect(options.map((option) => option.textContent!.replace(/\s/g, ' ').trim())).toEqual(['Any time', 'TodayDec 28', 'This monthDec 28 – 31'])
  options[2]!.click()
  await settle(1)
  expect(view.range.value).toEqual({ from: '2026-12-28', to: '2026-12-31', calendar: 'thisMonth' })
})

test('a name that is cut to the limits says one thing everywhere, chosen by the page or by a press, and grows with them', async () => {
  const max = ref('2026-12-28')
  const range = ref<TimeRange>(calendarRange('thisMonth', '2026-12-28'))
  const view = mount(() => h(RangePicker, { 'modelValue': range.value, 'max': max.value, 'steps': true, 'presets': ['thisMonth', 'lastMonth'], 'onUpdate:modelValue': (next: TimeRange) => (range.value = next) }))
  await drawn()
  const says = (): unknown[] => [trigger(view).textContent!.trim(), view.root.querySelector('[data-range="thisMonth"]')!.textContent!.replace(/\s/g, ' ').trim(), fields(view), view.root.querySelector('.ui-calendar__line')!.textContent!.trim()]
  await panel(view)
  const cut = ['This month', 'This monthDec 1 – 28', ['12/01/2026', '12/28/2026'], '28 days']
  expect(says()).toEqual(cut)
  view.root.querySelector<HTMLElement>('[data-range="lastMonth"]')!.click()
  await settle(1)
  view.root.querySelector<HTMLElement>('[data-range="thisMonth"]')!.click()
  await settle(1)
  expect(says()).toEqual(cut)
  setClock(at(2026, 11, 29, 0, 1))
  max.value = '2026-12-29'
  await settle(1)
  expect(range.value).toEqual({ from: '2026-12-01', to: '2026-12-29', calendar: 'thisMonth' })
  // The month before a month is a month.
  view.root.querySelector<HTMLButtonElement>('[aria-label="The time before"]')!.click()
  await settle(1)
  expect(toQuery(range.value)).toBe('2026-11-01..2026-11-30')
})

test('the last hour goes until now, counts no days, and while another day is typed no choice holds', async () => {
  const view = await open({ granularity: 'minute' }, relativeRange('-1h'))
  await panel(view)
  expect(view.root.querySelector<HTMLInputElement>('[name="to"]')!.placeholder).toBe('now')
  expect(view.root.querySelector('.ui-calendar__line')!.textContent).toBe('')
  const held = (): string | undefined => view.root.querySelector('[role="option"][aria-selected="true"]')?.textContent?.trim()
  expect(held()).toBe('Last hour')
  const field = view.root.querySelector<HTMLInputElement>('[name="from"]')!
  field.value = '11/20'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  expect(held()).toBeUndefined()
})

test('in a narrow bar it is a row of the sheet and a chip, and goes with all the others', async () => {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 360 })
  try {
    const range = ref<TimeRange>({ ...anyTime })
    const view = mount(defineComponent(() => () => h(FilterBar, { searchable: true }, { default: () => h(RangePicker, { 'modelValue': range.value, 'label': 'Date', 'onUpdate:modelValue': (next: TimeRange) => (range.value = next) }) })))
    await drawn()
    const press = async (selector: string): Promise<void> => {
      view.root.querySelector<HTMLElement>(selector)!.click()
      await drawn()
    }
    await press('.ui-filter-bar__more')
    expect(trigger(view)).toBeNull()
    expect(view.root.querySelector('.ui-filter-row')!.textContent).toBe('Date')
    await press('.ui-filter-row')
    await press('[data-range="thisMonth"]')
    // The choice was made: back at the list of filters, which says it.
    expect(view.root.querySelector('.ui-filter-row')!.textContent).toBe('DateThis month')
    expect(view.root.querySelector('.ui-filter-chip')!.textContent!.trim()).toBe('Date This month')
    await press('.ui-filter-chip__remove')
    expect(toQuery(range.value)).toBe('')
    expect(view.root.querySelector('.ui-filter-chip')).toBeNull()
    view.unmount()
  } finally {
    Object.defineProperty(Element.prototype, 'clientWidth', own)
  }
})

const moment = (day: number, hour: number, minute = 0): string => new Date(2026, 11, day, hour, minute).toISOString()

test('other days keep the times of a range that stands still, the last hour gives way to whole days', async () => {
  const view = await open({ granularity: 'minute' }, { from: moment(28, 15), to: moment(28, 17) })
  await panel(view)
  for (let press = 0; press < 2; press++) { day(view, '2026-12-27').click(); await settle(1) }
  expect(view.range.value).toEqual({ from: moment(27, 15), to: moment(27, 17) })
  view.range.value = relativeRange('-1h')
  await settle(1)
  for (let press = 0; press < 2; press++) { day(view, '2026-12-27').click(); await settle(1) }
  expect(view.range.value).toEqual({ from: '2026-12-27', to: '2026-12-27' })
})

test('"now" is the end that goes on', async () => {
  const view = await open({ granularity: 'minute' }, relativeRange('-1h'))
  await panel(view)
  await type(view, 'to', 'now')
  expect(view.sent).toEqual([])
  view.range.value = { from: moment(28, 8), to: moment(28, 9) }
  await settle(1)
  await type(view, 'to', 'now')
  expect(view.range.value).toEqual({ from: moment(28, 8), to: '' })
})

test('Enter after an end before the beginning asks for the beginning, and closes nothing', async () => {
  const view = await open({ required: true }, calendarRange('lastMonth', '2026-12-28'))
  await panel(view)
  const focused: string[] = []
  for (const field of view.root.querySelectorAll<HTMLInputElement>('.ui-range-panel__fields input')) field.focus = () => void focused.push(field.name)
  const to = view.root.querySelector<HTMLInputElement>('[name="to"]')!
  to.value = '10/31/2026'
  to.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  to.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await settle(2)
  expect([focused, view.sent, fields(view)]).toEqual([['from'], [], ['', '10/31/2026']])
})

test('a list that begins with a range says so when it is cleared, and begins with it again without a word', async () => {
  const fortnight: TimeRange = { from: '2026-12-28', to: '2027-01-10' }
  const view = await open({ syncQuery: 'due' }, fortnight)
  view.root.querySelector<HTMLButtonElement>('.ui-range-picker__clear')!.click()
  await settle(2)
  expect(view.router.currentRoute.value.query).toEqual({ due: 'any' })
  const again = await open({ syncQuery: 'due' }, fortnight, '/?due=any')
  expect(again.range.value).toEqual({ ...anyTime })
  await again.router.push('/')
  await settle(1)
  expect(again.range.value).toEqual(fortnight)
})

test('a page that begins with a name writes it into no address, however the limit cuts it', async () => {
  const view = await open({ syncQuery: true, max: '2026-12-28' }, calendarRange('thisMonth', '2026-12-28'))
  await settle(1)
  expect([view.range.value.to, view.router.currentRoute.value.query]).toEqual(['2026-12-28', {}])
})

test('a report takes no link with one end', async () => {
  const month = calendarRange('lastMonth', '2026-12-28')
  for (const link of ['2026-12-01..', '..2026-12-01', 'any']) expect((await open({ required: true, syncQuery: true }, month, `/?t=${link}`)).range.value).toEqual(month)
  expect((await open({ required: true, syncQuery: true }, month, '/?t=-7d')).range.value).toEqual(relativeRange('-7d'))
})

test('a beginning after the end of one day opens the end, and never swaps the two', async () => {
  const view = await open({ granularity: 'minute' }, { from: moment(28, 10), to: moment(28, 11) })
  await panel(view)
  await type(view, 'fromTime', '12')
  expect(view.range.value).toEqual({ from: moment(28, 12), to: moment(29, 0) })
  view.range.value = { from: moment(28, 10), to: moment(28, 11) }
  await settle(1)
  await type(view, 'toTime', '9 am')
  expect(view.range.value).toEqual({ from: moment(28, 0), to: moment(28, 9) })
})

test('a day alone in the last field is the next one, also when the range is today', async () => {
  const view = await open({}, calendarRange('today', '2026-12-28'))
  await panel(view)
  await type(view, 'to', '3')
  expect(view.range.value).toEqual({ from: '2026-12-28', to: '2027-01-03' })
})

describe('with a panel that opens', () => {
  usePopovers()
  test('open() of the page opens it and never closes it, a press on the button does both', async () => {
    const picker = ref<InstanceType<typeof RangePicker> | null>(null)
    const view = mount(defineComponent(() => () => h(RangePicker, { ref: picker, modelValue: anyTime })))
    await drawn()
    const shown = () => isShown(view.root.querySelector('[popover]')!)
    const seen = []
    for (const act of [() => picker.value!.open(), () => picker.value!.open(), () => trigger(view).click(), () => trigger(view).click()]) {
      void act()
      await drawn()
      seen.push(shown())
    }
    expect(seen).toEqual([true, true, false, true])
  })
})
