// DateField and TimeField mounted: what was typed is read on leaving, stays when it cannot be taken and
// says why, and keeps the form from being sent. The clock stands on Monday, 28.12.2026.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import { isShown, usePopovers } from '../../scripts/test/popover'
import type { Day } from '../dates'
import Field from '../Field/Field.vue'
import { setClock } from '../now'
import { useSubmit } from '../submit'
import TimeField from '../TimeField/TimeField.vue'
import DateField from './DateField.vue'

beforeEach(() => setClock(() => new Date(2026, 11, 28, 10).getTime()))
afterEach(() => setClock())

const input = (view: Mounted) => view.root.querySelector('input')!
const problem = (view: Mounted) => view.root.querySelector('[role="alert"]')?.textContent ?? null
async function type(view: Mounted, text: string, leave = true): Promise<void> {
  const field = input(view)
  field.focus()
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  if (leave) field.blur()
  await settle(1)
}
function open(props: Record<string, unknown> = {}, component: typeof DateField | typeof TimeField = DateField) {
  const value = ref<string | null>((props['modelValue'] as string | undefined) ?? null)
  const sent: (string | null)[] = []
  const view = mount(component, () => ({ ...props, modelValue: value.value, 'onUpdate:modelValue': (next: string | null) => { value.value = next; sent.push(next) } }))
  return { ...view, value, sent }
}

test('it shows what it read while typing, writes it on leaving, and says it once', async () => {
  const view = open()
  await settle(1)
  await type(view, 'next fri', false)
  expect(view.root.querySelector('.ui-date-field__reading')!.textContent).toBe('Fri, Jan 1, 2027')
  expect(view.value.value).toBeNull()
  input(view).blur()
  await settle(1)
  expect([view.value.value, input(view).value, view.sent, view.root.querySelector('.ui-date-field__reading')]).toEqual(['2027-01-01', '01/01/2027', ['2027-01-01'], null])
  await type(view, '01/01/2027')
  expect(view.sent).toHaveLength(1)
  await type(view, '')
  expect([view.value.value, problem(view)]).toEqual([null, null])
})

test('what is no date stays, the value is empty, and the sentence belongs to the field', async () => {
  const view = open({ modelValue: '2026-12-28' })
  await settle(1)
  await type(view, '32.12.')
  expect([view.value.value, input(view).value, problem(view)]).toEqual([null, '32.12.', 'Not a date. Write it like 12/28/2026, or "tomorrow".'])
  expect([input(view).validity.valid, input(view).getAttribute('aria-invalid'), document.getElementById(input(view).getAttribute('aria-describedby')!)!.textContent]).toEqual([false, 'true', problem(view)!])
  await type(view, '31.12.')
  expect([view.value.value, problem(view), input(view).validity.valid]).toEqual(['2026-12-31', null, true])
  // Another record is loaded into it.
  await type(view, 'x')
  view.value.value = '2026-11-02'
  await settle(1)
  expect([input(view).value, problem(view)]).toEqual(['11/02/2026', null])
})

test('a day that is not allowed says why, in the Field when the form is sent', async () => {
  const sent: Day[] = []
  const day = ref<Day | null>(null)
  const view = mount(defineComponent({
    setup() {
      const { form, errors } = useSubmit(async () => { sent.push(day.value!) })
      return () => h('form', form, [
        h(Field, { label: 'Booking date', error: errors['on'], required: true }, () => h(DateField, { name: 'on', modelValue: day.value, 'onUpdate:modelValue': (next: Day | null) => { day.value = next }, blocked: (each: Day) => (each < '2026-12-01' ? 'November is closed.' : undefined) })),
        h('button', { type: 'submit' }, 'Book'),
      ])
    },
  }))
  await settle(1)
  const send = async () => { view.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await settle(2) }
  await send()
  expect([problem(view), view.root.querySelector('label')!.getAttribute('for')]).toEqual(['Fill this in.', input(view).id])
  await type(view, '15.11.', false)
  key(input(view), 'Enter')
  await send()
  expect([view.root.querySelectorAll('[role="alert"]').length, problem(view), sent]).toEqual([1, 'November is closed.', []])
  await type(view, 'today', false)
  key(input(view), 'Enter')
  await send()
  expect([problem(view), sent, input(view).value]).toEqual([null, ['2026-12-28'], '12/28/2026'])
})

test('what the field wrote is selected, so the next key replaces it; what somebody typed is not', async () => {
  const view = open({ modelValue: '2026-12-28' })
  await settle(1)
  const selected = (): string => input(view).value.slice(input(view).selectionStart!, input(view).selectionEnd!)
  input(view).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  await settle(1)
  expect([document.activeElement === input(view), selected()]).toEqual([true, '12/28/2026'])
  key(input(view), 'ArrowUp')
  await settle(2)
  expect(selected()).toBe('12/29/2026')
  // Another field computes it anew while somebody stands in it.
  view.value.value = '2027-01-27'
  await settle(2)
  expect(selected()).toBe('01/27/2027')
  await type(view, '3/1', false)
  expect(input(view).selectionStart).toBe(input(view).selectionEnd)
  key(input(view), 'Enter')
  await settle(2)
  expect(selected()).toBe('03/01/2027')
})

test('Escape takes back what was typed, and only the next one belongs to the panel around it', async () => {
  const view = open({ modelValue: '2026-12-28' })
  await settle(1)
  await type(view, '1/5', false)
  expect(key(input(view), 'Escape').defaultPrevented).toBe(true)
  await settle(1)
  expect([input(view).value, view.sent]).toEqual(['12/28/2026', []])
  expect(key(input(view), 'Escape').defaultPrevented).toBe(false)
  // Also what could not be taken when somebody left.
  await type(view, '32.12.')
  expect(view.value.value).toBeNull()
  input(view).focus()
  key(input(view), 'Escape')
  await settle(1)
  expect([view.value.value, input(view).value, problem(view)]).toEqual(['2026-12-28', '12/28/2026', null])
})

test('a date that another field makes wrong says so at once, and is silent when it is right again', async () => {
  const min = ref<Day>('2026-12-28')
  const due = ref<Day | null>('2027-01-27')
  const view = mount(() => h(Field, { label: 'Due' }, () => h(DateField, { name: 'due', min: min.value, modelValue: due.value, 'onUpdate:modelValue': (next: Day | null) => { due.value = next } })))
  await settle(1)
  expect(problem(view)).toBeNull()
  min.value = '2027-02-15'
  await settle(2)
  expect([problem(view), due.value, input(view).getAttribute('aria-invalid')]).toEqual(['Not before 02/15/2027.', '2027-01-27', 'true'])
  min.value = '2027-01-01'
  await settle(2)
  expect([problem(view), input(view).validity.valid]).toEqual([null, true])
  // A record that comes with a date of long ago is not told off for it.
  min.value = '2027-01-01'
  due.value = '2020-05-05'
  await settle(2)
  expect(problem(view)).toBeNull()
})

test('the days typed are told to whoever draws them, and a read only date has no calendar', async () => {
  const told: (Day | null)[] = []
  const view = open({ after: '2026-03-01', onUnderstood: (day: Day | null) => told.push(day) })
  await settle(1)
  await type(view, '4/15')
  await type(view, 'x')
  expect([told, view.sent]).toEqual([['2026-04-15', null], ['2026-04-15', null]])
  const fixed = open({ modelValue: '2026-12-28', readonly: true })
  await settle(1)
  expect(fixed.root.querySelector('button')).toBeNull()
})

test('an English page in Germany writes the day first and begins the week on Monday, with English words', async () => {
  const view = open({ modelValue: '2026-12-08', region: 'de', min: '2026-12-01' })
  await settle(1)
  expect([input(view).value, input(view).placeholder]).toEqual(['08.12.2026', 'dd.mm.yyyy'])
  await type(view, '9/12')
  expect(view.value.value).toBe('2026-12-09')
  await type(view, '3 nov 2026')
  expect(problem(view)).toBe('Not before 01.12.2026.')
  await type(view, 'tomorrow')
  expect(input(view).value).toBe('29.12.2026')
  view.root.querySelector('button')!.click()
  await settle(2)
  const calendar = document.querySelector('.ui-date-field__calendar')!
  expect([calendar.querySelector("th")!.textContent!.trim().slice(0, 1), calendar.textContent!.includes('December 2026')]).toEqual(['M', true])
})

test('the arrow keys go by days and months, over closed days, and stop at the limits', async () => {
  const view = open({ max: '2027-01-31', blocked: (day: Day) => (['2027-01-02', '2027-01-03'].includes(day) ? 'Weekend.' : undefined) })
  await settle(1)
  const seen: (string | null)[] = []
  for (const each of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'PageUp']) {
    key(input(view), each)
    await settle(1)
    seen.push(view.value.value)
  }
  expect(seen).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-04', '2027-01-01', '2027-01-01'])
})

test('the calendar is made when it is asked for, and a day in it wins over the text', async () => {
  const view = open({ choices: [{ label: 'In 14 days', day: '2027-01-11' }, { label: 'Never', day: '2020-01-01' }], min: '2026-12-01' })
  await settle(1)
  expect(view.root.querySelector('.ui-calendar')).toBeNull()
  await type(view, 'nothing', false)
  key(input(view), 'ArrowDown', { altKey: true })
  await settle(2)
  expect(problem(view)).toContain('Not a date')
  // What may not be is not offered.
  expect([...view.root.querySelectorAll('.ui-date-field__choices button')].map((each) => each.textContent!.trim())).toEqual(['In 14 days'])
  view.root.querySelector<HTMLButtonElement>('.ui-calendar [data-day="2026-12-30"]')!.click()
  await settle(1)
  expect([view.value.value, input(view).value, problem(view)]).toEqual(['2026-12-30', '12/30/2026', null])
})

test('TimeField reads a time and steps to the next full quarter', async () => {
  const view = open({}, TimeField)
  await settle(1)
  await type(view, '930')
  expect([view.value.value, input(view).value.replace(/\s/g, ' ')]).toEqual(['09:30', '9:30 AM'])
  await type(view, '9:37 pm')
  key(input(view), 'ArrowUp')
  await settle(1)
  expect(view.value.value).toBe('21:45')
  for (const each of ['PageUp', 'PageUp', 'PageUp', 'ArrowDown']) {
    key(input(view), each)
    await settle(1)
  }
  // An hour keeps the minutes, over midnight, too.
  expect(view.value.value).toBe('00:30')
  await type(view, '25')
  expect([view.value.value, problem(view)?.replace(/\s/g, ' ')]).toEqual([null, 'Not a time. Write it like 9:30 AM.'])
})

test('a read-only date, and one without a calendar, opens none by the keyboard either', async () => {
  for (const props of [{ readonly: true }, { disabled: true }, { calendar: false }]) {
    const view = open({ modelValue: '2026-12-28', ...props })
    await settle(1)
    key(input(view), 'ArrowDown', { altKey: true })
    await settle(2)
    expect([view.root.querySelectorAll('.ui-calendar').length, view.sent]).toEqual([0, []])
  }
})

test('an emptied field reads nothing: no old day beside it, and an arrow key begins today', async () => {
  const told: (Day | null)[] = []
  const view = open({ modelValue: '2027-03-01', onUnderstood: (day: Day | null) => told.push(day) })
  await settle(1)
  await type(view, '', false)
  expect([view.root.querySelectorAll('.ui-date-field__reading').length, told]).toEqual([0, []])
  key(input(view), 'ArrowUp')
  await settle(1)
  expect(view.value.value).toBe('2026-12-28')
})

test('an arrow key makes no day and no time out of what cannot be read', async () => {
  for (const [component, text] of [[DateField, '99.99.'], [TimeField, '25']] as const) {
    const view = open({}, component)
    await settle(1)
    await type(view, text, false)
    key(input(view), 'ArrowDown')
    await settle(1)
    expect([input(view).value, view.value.value, problem(view)?.slice(0, 5)]).toEqual([text, null, 'Not a'])
  }
})

test('Escape takes back what the arrow keys did, not what was pressed in the calendar', async () => {
  const view = open({ modelValue: '08:15' }, TimeField)
  await settle(1)
  input(view).focus()
  key(input(view), 'ArrowUp')
  await settle(1)
  expect(view.value.value).toBe('08:30')
  expect(key(input(view), 'Escape').defaultPrevented).toBe(true)
  await settle(1)
  expect(view.value.value).toBe('08:15')
  expect(key(input(view), 'Escape').defaultPrevented).toBe(false)
  const date = open({ modelValue: '2026-12-28' })
  await settle(1)
  input(date).focus()
  key(input(date), 'ArrowDown', { altKey: true })
  await settle(2)
  date.root.querySelector<HTMLButtonElement>('.ui-calendar [data-day="2026-12-30"]')!.click()
  await settle(1)
  input(date).focus()
  expect(key(input(date), 'Escape').defaultPrevented).toBe(false)
  expect(date.value.value).toBe('2026-12-30')
})

test('Page keys move a time by an hour and keep its minutes; a step of nothing is a quarter', async () => {
  const view = open({ modelValue: '08:15', step: 0 }, TimeField)
  await settle(1)
  const seen: (string | null)[] = []
  for (const each of ['PageUp', 'PageDown', 'PageDown', 'ArrowUp']) {
    key(input(view), each)
    await settle(1)
    seen.push(view.value.value)
  }
  expect(seen).toEqual(['09:15', '08:15', '07:15', '07:30'])
})

test('the calendar opens on the chosen day, also after somebody looked at other months', async () => {
  const view = open({ modelValue: '2026-12-28' })
  await settle(1)
  const button = view.root.querySelector('button')!
  button.click()
  await settle(2)
  const title = (): string => view.root.querySelector('.ui-calendar__zoom')!.textContent!.trim()
  view.root.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click()
  await settle(1)
  expect(title()).toBe('January 2027')
  key(view.root.querySelector('.ui-calendar__zoom')!, 'Escape')
  button.click()
  await settle(1)
  button.click()
  await settle(2)
  expect(title()).toBe('December 2026')
})

test('what a short text means is told to those who do not see it, when the typing pauses', async () => {
  const view = open()
  await settle(1)
  await type(view, 'next fri', false)
  const status = (): string => view.root.querySelector('[role="status"]')!.textContent!
  expect(status()).toBe('')
  await Bun.sleep(700)
  await settle(1)
  expect(status()).toBe('Friday, January 1, 2027')
})

test('what was refused is taken as soon as another field makes room for it', async () => {
  const min = ref<Day>('2026-12-28')
  const value = ref<string | null>('2027-01-27')
  const view = mount(DateField, () => ({ min: min.value, after: min.value, modelValue: value.value, 'onUpdate:modelValue': (next: string | null) => { value.value = next } }))
  await settle(1)
  await type(view, '12/20/2026')
  expect([value.value, input(view).validity.valid]).toEqual([null, false])
  min.value = '2026-12-15'
  await settle(2)
  expect([value.value, input(view).value, input(view).validity.valid]).toEqual(['2026-12-20', '12/20/2026', true])
})

test('the button and its panel say which date they are about', async () => {
  const view = mount(defineComponent(() => () => h(Field, { label: 'Due' }, () => h(DateField, { modelValue: '2026-12-28' }))))
  const button = view.root.querySelector('button')!
  button.click()
  await settle(2)
  expect([button.getAttribute('aria-label'), document.querySelector('[popover]')!.getAttribute('aria-label')]).toEqual(['Open the calendar, Due', 'Choose a day, Due'])
})

test('a time that cannot be says why, and an arrow goes over it', async () => {
  const view = open({ modelValue: '01:45', blocked: (time: string) => (time.startsWith('02') ? 'The clocks skip this hour.' : undefined) }, TimeField)
  await settle(1)
  await type(view, '2:30')
  expect([view.value.value, problem(view)]).toEqual([null, 'The clocks skip this hour.'])
  await type(view, '1:45')
  key(input(view), 'ArrowUp')
  await settle(1)
  expect(view.value.value).toBe('03:00')
})

test('a step that is no whole number of minutes is a quarter of an hour', async () => {
  const view = open({ modelValue: '09:00', step: 7.5 }, TimeField)
  await settle(1)
  key(input(view), 'ArrowUp')
  await settle(1)
  expect(view.value.value).toBe('09:15')
})

test('an empty time shows the shape of one in every alphabet', async () => {
  const view = mount(defineComponent(() => { useI18n().locale.value = 'ar-EG'; return () => h(TimeField) }))
  await settle(1)
  expect(input(view).placeholder).toBe('--:--')
})

test('an arrow in an empty field begins with the first day there is', async () => {
  const view = open({ min: '2027-01-05', blocked: (day: Day) => (day === '2027-01-05' ? 'Full' : undefined) })
  await settle(1)
  input(view).focus()
  key(input(view), 'ArrowUp')
  await settle(1)
  expect(view.value.value).toBe('2027-01-06')
  const past = open({ max: '2026-06-30' })
  await settle(1)
  key(input(past), 'ArrowDown')
  await settle(1)
  expect(past.value.value).toBe('2026-06-30')
  // After the last day there is comes none.
  const last = open({ modelValue: '9999-12-31' })
  await settle(1)
  key(input(last), 'ArrowUp')
  await settle(1)
  expect(last.sent).toEqual([])
})

test('two figures of a year that lie beyond a limit are asked for in full', async () => {
  const view = open({ max: '2026-12-28' })
  await settle(1)
  await type(view, '12/28/28')
  expect(problem(view)).toBe('Not after 12/28/2026. Write the year with four figures.')
  await type(view, '12/29/2026')
  expect(problem(view)).toBe('Not after 12/28/2026.')
})

test('a page may ask for the keyboard with letters where dates have points', async () => {
  const modes = [open({ region: 'de' }), open({ region: 'de', inputmode: 'text' })]
  await settle(1)
  expect(modes.map((view) => input(view).inputMode || input(view).getAttribute('inputmode'))).toEqual(['decimal', 'text'])
})

test('the arrows of a time keep to what can be taken, and to their steps over midnight', async () => {
  const early = (time: string): string | undefined => (time < '10:00' ? 'We open at 10.' : undefined)
  const press = async (props: Record<string, unknown>, ...keys: string[]): Promise<string | null> => {
    const view = open(props, TimeField)
    await settle(1)
    for (const each of keys) { key(input(view), each); await settle(1) }
    return view.value.value
  }
  expect(await press({ blocked: early }, 'ArrowUp')).toBe('10:00')
  expect(await press({ step: 7, modelValue: '23:55' }, 'ArrowUp')).toBe('00:00')
  expect(await press({ step: 7, modelValue: '23:55' }, 'ArrowUp', 'ArrowDown')).toBe('23:55')
  expect(await press({ modelValue: '23:30' }, 'PageUp')).toBe('00:30')
  expect(await press({ modelValue: '00:30' }, 'PageDown')).toBe('23:30')
  expect(await press({}, 'ArrowDown')).toBe('09:00')
})

describe('with a panel that opens', () => {
  usePopovers()
  test('open() of the page opens it and never closes it, a press on the button does both', async () => {
    const field = ref<InstanceType<typeof DateField> | null>(null)
    const view = mount(defineComponent(() => () => h(DateField, { ref: field, modelValue: '2026-12-01', label: 'Due' })))
    const press = () => view.root.querySelector<HTMLButtonElement>('.ui-date-field__open')!.click()
    const seen = []
    for (const act of [() => field.value!.open(), () => field.value!.open(), press, press]) {
      void act()
      await settle(3)
      seen.push(isShown(view.root.querySelector('[popover]')!))
    }
    expect(seen).toEqual([true, true, false, true])
  })
})
