// Meter mounted: one meter with everything in its text; without a value or a limit it is text alone.
import { expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import Meter from './Meter.vue'

const show = (props: Record<string, unknown>): HTMLElement => mount(Meter as Component, () => ({ label: 'Assembly', ...props })).root
const meter = (root: HTMLElement) => root.querySelector('[role="meter"]')
const said = (root: HTMLElement) => meter(root)?.getAttribute('aria-valuetext')
const written = (root: HTMLElement) => root.querySelector('.ui-meter__numbers')?.textContent?.replace(/\s+/g, ' ').trim()

test('the numbers are written and said, the unit once', () => {
  const root = show({ value: 2.8, limit: 4.8, unit: 'h' })
  expect(written(root)).toBe('2.8 of 4.8 h')
  expect(said(root)).toBe('2.8 of 4.8\u00a0h')
  expect([meter(root)!.getAttribute('aria-label'), meter(root)!.getAttribute('aria-valuenow'), meter(root)!.getAttribute('aria-valuemax')]).toEqual(['Assembly', '2.8', '4.8'])
})

test('a unit may be a word that follows its number', () => {
  const root = show({ value: 9, limit: 8, unit: (amount: number, of: boolean) => (amount === 1 ? 'Tag' : of ? 'Tagen' : 'Tage') })
  expect(written(root)).toBe('1 Tag over9 of 8 Tagen')
  expect(said(root)).toBe('9 of 8\u00a0Tagen, 1\u00a0Tag over')
})

test('too much is a word, and the largest value stays true', () => {
  const root = show({ value: 46.5, limit: 40, unit: 'GB' })
  expect(said(root)).toBe('46.5 of 40\u00a0GB, 6.5\u00a0GB over')
  expect(meter(root)!.getAttribute('aria-valuemax')).toBe('46.5')
  expect(root.querySelector<HTMLElement>('.ui-meter')!.dataset['tone']).toBe('danger')
})

test('a target that was passed is no fault', () => {
  const root = show({ value: 312, limit: 280, target: true })
  expect(said(root)).toBe('312 of 280, 32 more')
  expect(root.querySelector<HTMLElement>('.ui-meter')!.dataset['tone']).toBeUndefined()
})

test('a change is said with what it leads to; the same value is no change', () => {
  expect(said(show({ value: 96, limit: 120, preview: 122.9 }))).toBe('96 of 120, 122.9 with this change, 2.9 over')
  expect(said(show({ value: 96, limit: 120, preview: 96 }))).toBe('96 of 120')
})

test('the mark is said, also when only the bar is shown', () => {
  const root = show({ value: 38, limit: 70, mark: { value: 49, label: 'Even pace today: 49' }, show: 'bar' })
  expect(said(root)).toBe('38 of 70, Even pace today: 49')
  expect(written(root)).toBeUndefined()
})

test('no limit and no value are text, never a bar at zero', () => {
  for (const [props, text] of [[{ value: 1.93, limit: null }, '1.93, no limit set'], [{ value: null, limit: 40 }, 'Not known yet'], [{ value: null, limit: 40, missing: 'only the owner sees this' }, 'only the owner sees this']] as const) {
    for (const how of ['all', 'bar']) {
      const root = show({ ...props, show: how })
      expect(meter(root)).toBeNull()
      expect(root.querySelector('.ui-meter__part')).toBeNull()
      expect(root.textContent!.replace(/\s+/g, ' ')).toContain(text)
      expect(root.textContent).toContain('Assembly')
    }
  }
})

test('what is left is said where it is asked for, and what is over in the same place', () => {
  expect(said(show({ value: 96, limit: 120, unit: 'h', remaining: true }))).toBe('96 of 120\u00a0h, 24\u00a0h left')
  expect(written(show({ value: 96, limit: 120, preview: 108.5, unit: 'h', remaining: true }))).toBe('11.5 h left96108.5 of 120 h')
  expect(said(show({ value: 121, limit: 120, unit: 'h', remaining: true }))).toBe('121 of 120\u00a0h, 1\u00a0h over')
})

test('what is written as nothing is nothing: a sum with a rounding error is not over', () => {
  const euro = (value: number) => value.toFixed(2)
  for (const value of [100.004, 0.1 + 0.2 + 99.7 + 1e-9]) {
    const root = show({ value, limit: 100, format: euro })
    expect([said(root), root.querySelector<HTMLElement>('.ui-meter')!.dataset['tone'], root.querySelector('.ui-meter__limit')]).toEqual(['100.00 of 100.00', undefined, null])
  }
  expect(said(show({ value: 96, limit: 120, preview: 96.001, format: euro }))).toBe('96.00 of 120.00')
  expect(said(show({ value: 100.006, limit: 100, format: euro }))).toBe('100.01 of 100.00, 0.01 over')
  // Written differently they are not the same, however small the difference is: no amount is replaced, and nobody reads "0.0 over".
  const near = show({ value: 1.06, limit: 1.04, remaining: true, format: (value: number) => value.toFixed(1) })
  expect([said(near), near.querySelector<HTMLElement>('.ui-meter')!.dataset['tone']]).toEqual(['1.1 of 1.0', 'danger'])
  expect(said(show({ value: 100, limit: 100, remaining: true, format: euro }))).toBe('100.00 of 100.00, 0.00 left')
})

test('a credit is a value below zero for a machine too, and a mark that is no number is not named', () => {
  const credit = meter(show({ value: -12, limit: 40 }))!
  expect(['aria-valuemin', 'aria-valuenow', 'aria-valuemax', 'aria-valuetext'].map(name => credit.getAttribute(name))).toEqual(['-12', '-12', '40', '-12 of 40'])
  const root = show({ value: 38, limit: 70, mark: { value: Number.NaN, label: 'Even pace today: 49' } })
  expect([said(root), root.querySelector('.ui-meter__foot')]).toEqual(['38 of 70', null])
})

test('a number that is none is not known', () => {
  expect(show({ value: Number.NaN, limit: 40 }).textContent).toContain('Not known yet')
  expect(said(show({ value: 3, limit: 40, preview: Number.NaN }))).toBe('3 of 40')
  expect(show({ value: 3, limit: Number.NaN }).textContent).toContain('3, limit not known')
  expect(show({ value: 3, limit: Number.POSITIVE_INFINITY }).textContent).toContain('3, no limit set')
})

test('the bar alone does not write a number that stands beside it: only why there is no bar', () => {
  const root = show({ value: 1.93, limit: null, show: 'bar' })
  const seen = [...root.querySelectorAll('.ui-meter__instead > :not(.ui-visually-hidden)')].map(each => each.textContent)
  expect(seen).toEqual(['No limit set'])
})
