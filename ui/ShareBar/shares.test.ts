// The parts of a whole: percentages that add up, and none where the whole is not known.
import { expect, test } from 'bun:test'
import { percentText, sharesOf } from './shares'

const percents = (values: (number | null)[]) => sharesOf(values).map(({ percent }) => percent)
const text = (values: (number | null)[]) => sharesOf(values).map(share => percentText(share, fraction => `${Math.round(fraction * 100)}%`))

test('whole percentages add up to 100, whatever the rounding', () => {
  expect(percents([1, 1, 1])).toEqual([34, 33, 33])
  for (const values of [[19189.25, 2024.6, 490.28, 1003.72], [148.2, 61.4, 12.9, 7.6, 0.8], [7, 7, 7, 7, 7, 7], [1, 0, 999]]) {
    expect(percents(values).reduce((sum, percent) => sum! + percent!, 0)).toBe(100)
  }
})

test('equal parts of less than one percent are said alike', () => {
  expect(text([992, 4, 4])).toEqual(['99%', '<1%', '<1%'])
  expect(text([98.2, 0.6, 0.6, 0.6])).toEqual(['98%', '<1%', '<1%', '<1%'])
  expect(text([99, 1])).toEqual(['99%', '1%'])
  expect(text([148.2, 61.4, 12.9, 7.6, 0.8])).toEqual(['64%', '27%', '6%', '3%', '<1%'])
})

test('a little is not nothing, and almost all is not all', () => {
  expect(text([1, 999])).toEqual(['<1%', '>99%'])
  expect(text([0, 12])).toEqual(['0%', '100%'])
})

test('a part below zero or not known is not drawn, and then no part has a percentage', () => {
  expect(sharesOf([30, 10, -5])).toEqual([{ width: 75, percent: undefined }, { width: 25, percent: undefined }, { width: 0, percent: undefined }])
  expect(percents([30, null])).toEqual([undefined, undefined])
})

test('nothing to divide', () => {
  expect(sharesOf([])).toEqual([])
  expect(text([0, 0])).toEqual([undefined, undefined])
})
