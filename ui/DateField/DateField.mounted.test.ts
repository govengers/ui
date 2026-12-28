// DateField and TimeField mounted: what was typed is read on leaving, stays when it cannot be taken and
// says why, and keeps the form from being sent. The clock stands on Monday, 28.12.2026.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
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
  expect(view.root.querySelector('.ui-date-field__reading')!.textContent).toBe('Fri, 01/01/2027')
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
  expect([view.value.value, input(view).value, problem(view)]).toEqual([null, '32.12.', 'This is no date. Write it like 12/28/2026, or "tomorrow".'])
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
  expect(problem(view)).toContain('This is no date')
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
  expect(view.value.value).toBe('23:45')
  await type(view, '25')
  expect([view.value.value, problem(view)?.replace(/\s/g, ' ')]).toEqual([null, 'This is no time. Write it like 9:30 AM.'])
})
