// The changed files of the two reviews, as text before and after; rules/lines.ts counts what changed.
import type { ReviewFile } from '../model'

const lines = (...text: string[]): string => text.join('\n')

export const calendarFiles: ReviewFile[] = [
  {
    name: 'site/calendar/calendar.ts',
    before: lines(
      '/** The days of a month, for the date picker. */',
      'export function daysOf(month: Date): Date[] {',
      '  const days: Date[] = []',
      '  const DAY = 24 * 60 * 60 * 1000',
      '  let day = startOfMonth(month).getTime()',
      '  while (new Date(day).getMonth() === month.getMonth()) {',
      '    days.push(new Date(day))',
      '    day += DAY',
      '  }',
      '  return days',
      '}',
      '',
      'export const isSailingDay = (day: Date): boolean => !closed.has(key(day))',
    ),
    after: lines(
      '/** The days of a month, for the date picker. Counted by the calendar: a day has 23, 24 or 25 hours. */',
      'export function daysOf(month: Date): Date[] {',
      '  const year = month.getFullYear()',
      '  const index = month.getMonth()',
      '  const count = new Date(year, index + 1, 0).getDate()',
      '  return Array.from(',
      '    { length: count },',
      '    (_, day) => new Date(year, index, day + 1),',
      '  )',
      '}',
      '',
      'export const isSailingDay = (day: Date): boolean => !closed.has(key(day))',
    ),
  },
  {
    name: 'site/calendar/calendar.test.ts',
    before: lines('import { expect, test } from \'bun:test\'', 'import { daysOf } from \'./calendar\'', ''),
    after: lines(
      'import { expect, test } from \'bun:test\'',
      'import { daysOf } from \'./calendar\'',
      '',
      'const keys = (month: Date) => daysOf(month).map((day) => day.getDate())',
      '',
      'test.each([',
      '  [\'the clocks go back\', new Date(2027, 9, 1), 31],',
      '  [\'the clocks go forward\', new Date(2027, 2, 1), 31],',
      '  [\'a leap year\', new Date(2028, 1, 1), 29],',
      '  [\'a common year\', new Date(2027, 1, 1), 28],',
      '  [\'a short month\', new Date(2027, 3, 1), 30],',
      '  [\'the turn of the year\', new Date(2027, 11, 1), 31],',
      '])(\'every day once: %s\', (_, month, count) => {',
      '  expect(keys(month)).toHaveLength(count)',
      '  expect(new Set(keys(month)).size).toBe(count)',
      '})',
      '',
    ),
  },
  {
    name: 'site/booking/DatePicker.vue',
    before: lines(
      '<script setup lang="ts">',
      'const days = computed(() => {',
      '  const all = daysOf(props.month)',
      '  // one day too many in October, see ticket 1182',
      '  return props.month.getMonth() === 9 ? all.slice(0, 31) : all',
      '})',
      '</script>',
    ),
    after: lines('<script setup lang="ts">', 'const days = computed(() => daysOf(props.month))', '</script>'),
  },
]

/** What Site mechanic had made of refund.ts before a test failed on it. */
export const refundFirst: ReviewFile = {
  name: 'checkout/refund.ts',
  before: lines(
    'import { refund } from \'paylib\'',
    '',
    'export const payBack = (order: Order, amount: Cents) =>',
    '  refund(order.charge, amount)',
  ),
  after: lines(
    'import { refundPayment } from \'paylib\'',
    '',
    'export const payBack = (order: Order, amount: Cents) =>',
    '  refundPayment(order.payment, { amount })',
  ),
}

export const paymentFiles: ReviewFile[] = [
  {
    name: 'checkout/pay.ts',
    before: lines(
      'import { createCharge, capture } from \'paylib\'',
      '',
      'export async function pay(order: Order, card: Card) {',
      '  const charge = await createCharge(order.total, card)',
      '  await capture(charge.id)',
      '  return charge.id',
      '}',
    ),
    after: lines(
      'import { createPayment, confirm } from \'paylib\'',
      '',
      'export async function pay(order: Order, card: Card) {',
      '  const payment = await createPayment({ amount: order.total, card })',
      '  const { status } = await confirm(payment.id)',
      '  if (status !== \'paid\') throw new NotPaid(status)',
      '  return payment.id',
      '}',
    ),
  },
  {
    name: 'checkout/refund.ts',
    before: refundFirst.before,
    after: lines(
      'import { refundPayment } from \'paylib\'',
      '',
      '// 8.3 refuses more than what was paid, not more than the order.',
      'export const payBack = (order: Order, amount: Cents) =>',
      '  refundPayment(order.payment, { amount: Math.min(amount, order.paid) })',
    ),
  },
  {
    name: 'package.json',
    before: lines('{', '  "dependencies": {', '    "paylib": "^7.9.2",', '    "vue": "^3.5.44"', '  }', '}'),
    after: lines('{', '  "dependencies": {', '    "paylib": "^8.3.0",', '    "vue": "^3.5.44"', '  }', '}'),
  },
]

/** What a run makes of its files when a review asks for changes: once, and what it says to it. */
export const revised: Record<string, { files: readonly ReviewFile[]; checks: string; says: string }> = {
  'R-2413': {
    says: 'The tests are named after ticket 1182 now, and two more months are tested.', checks: '226 of 226 tests passed',
    files: calendarFiles.map((file) => (file.name.endsWith('.test.ts') ? { ...file, after: file.after.replace('\'every day once: %s\'', '\'ticket 1182, every day once: %s\'').replace('  [\'the turn of the year\'', '  [\'the first month\', new Date(2019, 0, 1), 31],\n  [\'today\', new Date(2026, 10, 1), 30],\n  [\'the turn of the year\'') } : file)),
  },
  'R-2419': {
    says: 'What can be paid back at most has a name of its own in refund.ts, and the log says when it was less than asked.', checks: '218 of 218 tests passed',
    files: paymentFiles.map((file) => (file.name === refundFirst.name ? {
      ...file,
      after: lines(
        'import { refundPayment } from \'paylib\'',
        '',
        '// 8.3 refuses more than what was paid, not more than the order.',
        'export const payBack = (order: Order, amount: Cents) => {',
        '  const atMost = Math.min(amount, order.paid)',
        '  if (atMost < amount) log.info(\'paid back less\', { order: order.id, amount, atMost })',
        '  return refundPayment(order.payment, { amount: atMost })',
        '}',
      ),
    } : file)),
  },
}
/** From what stood in the files of a review to what stands there after it. */
const between = (before: readonly ReviewFile[], after: readonly ReviewFile[]): ReviewFile[] => after.flatMap((file, at) => (file.after === before[at]!.after ? [] : [{ ...file, before: before[at]!.after }]))

/** What a step wrote into the files, by its run and the sentence it leaves behind. */
export const changedIn: Record<string, readonly ReviewFile[]> = {
  'R-2413: Changed 3 files': calendarFiles,
  'R-2419: Changed 3 files': paymentFiles.map((file) => (file.name === refundFirst.name ? refundFirst : file)),
  // After the failed test: from what it had made of the file to what stands there now.
  'R-2419: Changed refund.ts': paymentFiles.filter(({ name }) => name === refundFirst.name).map((file) => ({ ...file, before: refundFirst.after })),
  'R-2413: Changed it on your comment': between(calendarFiles, revised['R-2413']!.files),
  'R-2419: Changed it on your comment': between(paymentFiles, revised['R-2419']!.files),
}
