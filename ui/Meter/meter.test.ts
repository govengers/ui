// What a Meter draws: every amount to scale, the limit where it is, nothing cut off without a word.
import { expect, test } from 'bun:test'
import { draw } from './meter'

test('up to the limit the end of the bar is the limit', () => {
  expect(draw({ value: 30, limit: 40 })).toEqual({ limit: 100, is: { from: 0, to: 75 }, over: { from: 100, to: 100 }, change: { from: 75, to: 75 }, changeOver: { from: 100, to: 100 }, mark: undefined })
})

test('beyond the limit the drawing grows and the limit moves in', () => {
  const { limit, is, over } = draw({ value: 50, limit: 40 })
  expect([limit, is, over]).toEqual([80, { from: 0, to: 80 }, { from: 80, to: 100 }])
})

test('a change is the part between now and then, more or less', () => {
  const more = draw({ value: 30, limit: 40, preview: 50 })
  expect([more.is, more.change, more.over, more.changeOver]).toEqual([{ from: 0, to: 60 }, { from: 60, to: 80 }, { from: 80, to: 80 }, { from: 80, to: 100 }])
  const less = draw({ value: 40, limit: 40, preview: 10 })
  expect([less.is, less.change]).toEqual([{ from: 0, to: 25 }, { from: 25, to: 100 }])
  const back = draw({ value: 50, limit: 40, preview: 45 })
  expect([back.is, back.change, back.over, back.changeOver]).toEqual([{ from: 0, to: 80 }, { from: 80, to: 80 }, { from: 80, to: 90 }, { from: 90, to: 100 }])
})

test('reach puts the limits of several meters under each other, and gives way to a larger value', () => {
  expect(draw({ value: 10, limit: 40, reach: 1.25 }).limit).toBe(80)
  expect(draw({ value: 100, limit: 40, reach: 1.25 }).limit).toBe(40)
})

test('a mark beyond the value has its place too', () => {
  expect(draw({ value: 10, limit: 40, mark: 20 }).mark).toBe(50)
  expect(draw({ value: 10, limit: 40, mark: 50 })).toMatchObject({ limit: 80, mark: 100 })
})

test('zero, a credit and a limit of zero draw something true', () => {
  expect(draw({ value: 0, limit: 40 }).is).toEqual({ from: 0, to: 0 })
  expect(draw({ value: -12, limit: 40 }).is).toEqual({ from: 0, to: 0 })
  expect(draw({ value: 0, limit: 0 }).limit).toBe(100)
  expect(draw({ value: 5, limit: 0 })).toMatchObject({ limit: 0, over: { from: 0, to: 100 } })
})
