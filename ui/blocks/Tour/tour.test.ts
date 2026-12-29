import { expect, test } from 'bun:test'
import type { DrivePlan } from '../../agent/types'
import { countOf, outlineOf, stopsOf } from './tour'

const plan: DrivePlan = {
  goal: 'Pay an invoice',
  steps: [
    { kind: 'navigate', path: '/invoices' },
    { kind: 'spotlight', target: { page: 'invoices.list' }, say: 'Open invoices.' },
    { kind: 'click', target: { action: 'pay' }, say: 'Paying', ask: 'Pay it here.' },
    { kind: 'wait', target: { selector: '.receipt' } },
    { kind: 'navigate', path: '/receipts' },
    { kind: 'fill', target: { field: 'note' }, value: 'Paid', say: 'A note for the books.' },
  ],
}

test('going somewhere belongs to the stop after it; the person reads what they are asked to do', () => {
  expect(stopsOf(plan)).toEqual([
    { target: { page: 'invoices.list' }, text: 'Open invoices.', until: 'next', path: '/invoices' },
    { target: { action: 'pay' }, text: 'Pay it here.', until: 'press' },
    { target: { selector: '.receipt' }, text: '', until: 'there' },
    { target: { field: 'note' }, text: 'A note for the books.', until: 'value', value: 'Paid', path: '/receipts' },
  ])
})

test('what is moved by keys brings along where it begins and what the card leaves free', () => {
  const [bar, lab, late] = [{ selector: '#freeze' }, { selector: '#lab' }, { selector: '.late' }]
  expect(stopsOf({ goal: 'Move it', steps: [{ kind: 'keys', target: bar, keys: ['ArrowRight'], until: late, from: bar, clear: lab, say: 'Pull it.' }] })).toEqual([
    { target: bar, text: 'Pull it.', until: 'done', brings: late, keys: ['ArrowRight'], from: bar, clear: lab },
  ])
})

test('waiting is not counted', () => {
  const stops = stopsOf(plan)
  expect([0, 1, 2, 3].map(index => countOf(stops, index))).toEqual([{ step: 1, total: 3 }, { step: 2, total: 3 }, { step: 2, total: 3 }, { step: 3, total: 3 }])
})

test('other words are the same tour, another target is not', () => {
  const german: DrivePlan = { goal: 'x', steps: plan.steps.map(step => ({ ...step, say: 'Hier' })) as DrivePlan['steps'] }
  expect(outlineOf(german)).toBe(outlineOf(plan))
  expect(outlineOf({ ...plan, steps: plan.steps.slice(1) })).not.toBe(outlineOf(plan))
  expect(outlineOf(null)).toBe('')
})

test('a press says what it brings, for those who do it another way', () => {
  expect(stopsOf({ goal: 'x', steps: [{ kind: 'click', target: { selector: '#hit' }, until: { selector: '#plan' }, say: 'Open it.' }] })).toEqual([{ target: { selector: '#hit' }, text: 'Open it.', until: 'press', brings: { selector: '#plan' } }])
})
